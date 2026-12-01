package com.prettynails.controller;

import com.prettynails.dto.AdminDtos.GeneralSettingsDto;
import com.prettynails.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PublicSettingsController {

    private final AdminService adminService;

    @GetMapping("/settings/general")
    public ResponseEntity<GeneralSettingsDto> getGeneralSettings() {
        return ResponseEntity.ok(adminService.getGeneralSettings());
    }
}