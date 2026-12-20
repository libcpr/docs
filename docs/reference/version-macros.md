---
title: "Version macros"
sidebar_position: 1
---

The generated `<cpr/cprver.h>` header provides `CPR_VERSION` as a string and `CPR_VERSION_MAJOR`, `CPR_VERSION_MINOR`, and `CPR_VERSION_PATCH` as integers. `CPR_VERSION_NUM` packs those three components into a hexadecimal integer in the form `0xAABBCC`. For example, `0x010F01` represents cpr 1.15.1.

Starting with cpr 1.16.0, both the headers and `import cpr;` expose `cpr::CPR_VERSION_STRING`, `cpr::CPR_VERSION_HEX`, and `cpr::CPR_VERSION_MAJOR_NUM`, `cpr::CPR_VERSION_MINOR_NUM`, and `cpr::CPR_VERSION_PATCH_NUM`. Use the header macros for preprocessor checks and the typed constants from module code.
