package com.fittrack.database;

import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import java.io.IOException;
import java.util.Arrays;

/** What Flyway must apply, read from the migration files so adding one never breaks these tests. */
record MigrationFiles(int count, String latestVersion) {

    static MigrationFiles read() throws IOException {
        int[] versions = Arrays.stream(new PathMatchingResourcePatternResolver()
                        .getResources("classpath:db/migration/V*__*.sql"))
                .mapToInt(file -> Integer.parseInt(file.getFilename().substring(1, file.getFilename().indexOf("__"))))
                .sorted()
                .toArray();
        return new MigrationFiles(versions.length, String.valueOf(versions[versions.length - 1]));
    }
}
