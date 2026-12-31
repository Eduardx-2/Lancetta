package com.lancetti.cetti;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Testcontainers(disabledWithoutDocker = true)
@EnabledIf("com.lancetti.cetti.PodmanSocketSmokeTest#podmanSocketExists")
class PodmanSocketSmokeTest {

	@Container
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
			DockerImageName.parse("docker.io/pgvector/pgvector:pg18")
					.asCompatibleSubstituteFor("postgres"))
			.withDatabaseName("lancetta")
			.withUsername("eduardxwatch")
			.withPassword("test");

	static boolean podmanSocketExists() {
		String runtimeDir = System.getenv("XDG_RUNTIME_DIR");
		if (runtimeDir == null || runtimeDir.isBlank()) {
			return false;
		}
		return Files.exists(Path.of(runtimeDir, "podman", "podman.sock"));
	}

	@Test
	void selectOneAndVectorAvailable() throws Exception {
		assertTrue(POSTGRES.isRunning());
		try (Connection conn = DriverManager.getConnection(
				POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
				var stmt = conn.createStatement()) {
			try (ResultSet one = stmt.executeQuery("SELECT 1")) {
				assertTrue(one.next());
				assertEquals(1, one.getInt(1));
			}
			try (ResultSet ext = stmt.executeQuery(
					"SELECT COUNT(*) FROM pg_available_extensions WHERE name = 'vector'")) {
				assertTrue(ext.next());
				assertEquals(1, ext.getInt(1));
			}
		}
	}
}
