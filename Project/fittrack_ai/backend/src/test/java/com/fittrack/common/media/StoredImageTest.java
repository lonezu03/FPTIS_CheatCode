package com.fittrack.common.media;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.workout.dto.CreateExerciseRequest;
import com.fittrack.workout.dto.UpdateExerciseRequest;
import com.fittrack.workout.repository.ExerciseRepository;
import com.fittrack.workout.service.ExerciseService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class StoredImageTest {

    @Autowired WebApplicationContext context;
    @Autowired ExerciseService exercises;
    @Autowired ExerciseRepository repository;
    @Autowired StoredImageRepository images;
    MockMvc mvc;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void keepsImageBytesOutOfTheCatalogRowAndServesThemWithALongLivedVersionedUrl() throws Exception {
        byte[] png = png(3);
        var created = exercises.create(create("Bài có ảnh", dataUri(png)));

        assertThat(repository.findById(created.getId()).orElseThrow().getImageUrl())
                .startsWith("stored:").hasSizeLessThan(80);
        assertThat(created.getImageUrl()).matches("/api/media/exercises/" + created.getId() + "\\?v=[0-9a-f]{16}");

        repository.flush();
        mvc.perform(get(created.getImageUrl()))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(png))
                .andExpect(header().string("CDN-Cache-Control", "public, max-age=31536000"));
        // A guessed or outdated version is still answered, but must not be pinned in the CDN.
        mvc.perform(get("/api/media/exercises/" + created.getId() + "?v=old"))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist("CDN-Cache-Control"));
        mvc.perform(get("/api/media/exercises/unknown")).andExpect(status().isNotFound());
    }

    @Test
    void keepsTheImageWhenTheFormSendsItsUrlBackAndReplacesItWhenAnotherIsUploaded() throws Exception {
        var created = exercises.create(create("Bài giữ ảnh", dataUri(png(4))));
        String reference = repository.findById(created.getId()).orElseThrow().getImageUrl();

        var same = exercises.update(created.getId(), update("Bài đổi tên", created.getImageUrl()));
        assertThat(repository.findById(created.getId()).orElseThrow().getImageUrl()).isEqualTo(reference);
        assertThat(same.getImageUrl()).isEqualTo(created.getImageUrl());

        var changed = exercises.update(created.getId(), update("Bài đổi tên", dataUri(png(5))));
        assertThat(changed.getImageUrl()).isNotEqualTo(created.getImageUrl());

        var removed = exercises.update(created.getId(), update("Bài đổi tên", ""));
        assertThat(removed.getImageUrl()).isNull();
    }

    @Test
    void identicalImagesAreStoredOnceAndOldEmbeddedRowsStillWork() throws Exception {
        long before = images.count();
        exercises.create(create("Bài một", dataUri(png(6))));
        var second = exercises.create(create("Bài hai", dataUri(png(6))));
        assertThat(images.count()).isEqualTo(before + 1);

        var row = repository.findById(second.getId()).orElseThrow();
        row.setImageUrl(dataUri(png(7)));
        repository.saveAndFlush(row);
        mvc.perform(get("/api/media/exercises/" + second.getId()))
                .andExpect(status().isOk()).andExpect(content().bytes(png(7)));
    }

    private static CreateExerciseRequest create(String name, String image) {
        var request = new CreateExerciseRequest();
        request.setName(name);
        request.setMuscleGroup("Ngực");
        request.setEquipment("Tạ đơn");
        request.setImageUrl(image);
        return request;
    }

    private static UpdateExerciseRequest update(String name, String image) {
        var request = new UpdateExerciseRequest();
        request.setName(name);
        request.setMuscleGroup("Ngực");
        request.setEquipment("Tạ đơn");
        request.setImageUrl(image);
        return request;
    }

    private static byte[] png(int size) throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB), "png", output);
        return output.toByteArray();
    }

    private static String dataUri(byte[] png) {
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(png);
    }
}
