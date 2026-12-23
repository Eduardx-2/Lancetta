package com.lancetti.cetti;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = {
        "com.controller",
        "com.errors"
})
public class CettiApplication {

	public static void main(String[] args) {
		SpringApplication.run(CettiApplication.class, args);
	}

}
