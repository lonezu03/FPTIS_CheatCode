package com.fittrack.bodytracking.service;

import com.fittrack.bodytracking.dto.BodyMeasurementResponse;
import com.fittrack.bodytracking.dto.CreateBodyMeasurementRequest;
import com.fittrack.bodytracking.dto.UpdateBodyMeasurementRequest;
import com.fittrack.bodytracking.entity.BodyMeasurement;
import com.fittrack.bodytracking.mapper.BodyMeasurementMapper;
import com.fittrack.bodytracking.repository.BodyMeasurementRepository;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import com.fittrack.common.exception.ResourceNotFoundException;
import java.time.LocalDate;

import java.util.List;
import org.springframework.data.domain.PageRequest;
import com.fittrack.common.dto.PageResponse;

@Service
@RequiredArgsConstructor
public class BodyMeasurementService {

    private final BodyMeasurementRepository repository;
    private final BodyMeasurementMapper mapper;

    public BodyMeasurementResponse create(User user, CreateBodyMeasurementRequest request) {
        validate(request.getWeight(), request.getWaist(), request.getChest(), request.getArm(), request.getThigh(),
                request.getRecordDate());
        BodyMeasurement measurement = BodyMeasurement.builder()
                .user(user)
                .weight(request.getWeight())
                .waist(request.getWaist())
                .chest(request.getChest())
                .arm(request.getArm())
                .thigh(request.getThigh())
                .recordDate(request.getRecordDate())
                .build();

        BodyMeasurement saved = repository.save(measurement);

        return mapper.toResponse(saved);
    }

    private void validate(Double weight, Double waist, Double chest, Double arm, Double thigh, LocalDate date) {
        if (weight == null && waist == null && chest == null && arm == null && thigh == null) {
            throw new IllegalArgumentException("Nhập ít nhất một chỉ số cơ thể");
        }
        range("Cân nặng", weight, 20, 500, "kg");
        range("Vòng eo", waist, 30, 250, "cm");
        range("Vòng ngực", chest, 30, 250, "cm");
        range("Vòng bắp tay", arm, 10, 100, "cm");
        range("Vòng đùi", thigh, 20, 150, "cm");
        // One day of slack for a phone in a time zone ahead of the server.
        if (date != null && date.isAfter(LocalDate.now().plusDays(1))) {
            throw new IllegalArgumentException("Ngày đo không thể ở tương lai");
        }
    }

    private void range(String label, Double value, int min, int max, String unit) {
        if (value != null && !(value >= min && value <= max)) {
            throw new IllegalArgumentException(label + " phải từ " + min + " đến " + max + " " + unit);
        }
    }

    public List<BodyMeasurementResponse> getMyMeasurements(User user) {
        return mapper.toResponseList(repository.findByUserOrderByRecordDateDesc(user));
    }

    public PageResponse<BodyMeasurementResponse> getMyMeasurementsPage(
            User user,
            int page,
            int size
    ) {
        var result = repository.findByUserOrderByRecordDateDescCreatedAtDesc(
                user,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100))
        ).map(mapper::toResponse);
        return PageResponse.from(result);
    }

    public void delete(User user, String id) {
        BodyMeasurement measurement = repository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lần đo"));

        repository.delete(measurement);
    }

    public BodyMeasurementResponse update(
            User user,
            String id,
            UpdateBodyMeasurementRequest request
    ) {
        BodyMeasurement measurement = repository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lần đo"));

        validate(request.getWeight(), request.getWaist(), request.getChest(), request.getArm(), request.getThigh(),
                request.getRecordDate());
        measurement.setWeight(request.getWeight());
        measurement.setWaist(request.getWaist());
        measurement.setChest(request.getChest());
        measurement.setArm(request.getArm());
        measurement.setThigh(request.getThigh());
        if (request.getRecordDate() != null) measurement.setRecordDate(request.getRecordDate());

        BodyMeasurement saved = repository.save(measurement);

        return mapper.toResponse(saved);
    }
}

