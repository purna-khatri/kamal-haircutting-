# Kamal Hair Cutting — Local Windows 11 & Laragon Routing Guide

This web application runs live in Node.js + Express + React/Vite. When deploying on a local Windows 11 Laragon Apache host to serve both folder spellings from one codebase without duplication:

## Apache Alias Configuration (`C:\laragon\etc\apache2\sites-enabled\kamal-haircutting.conf`)

```apache
Alias /kamal-haircutting "C:/laragon/www/kamal-haircutting/public"
Alias /kamal-hair-cutting "C:/laragon/www/kamal-haircutting/public"

<Directory "C:/laragon/www/kamal-haircutting/public">
    Options -Indexes +FollowSymLinks
    AllowOverride All
    Require all granted
    RewriteEngine On
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule ^ index.html [QSA,L]
</Directory>
```

## Exact Routes Handled
- Public Website: `http://localhost/kamal-haircutting/` (also `/`)
- Admin Login: `http://localhost/kamal-hair-cutting/admin` (also `/admin`)
- Customer Login: `http://localhost/kamal-haircutting/login` (also `/login`)

## MySQL Schema
Import `database/schema.sql` into `kamal_haircutting_db` via phpMyAdmin or HeidiSQL.
Default business hours seed Sunday–Friday open (`08:30–19:30`, `Asia/Kathmandu`) and Saturday closed.
