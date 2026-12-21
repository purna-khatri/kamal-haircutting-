# Kamal Hair Cutting — GitHub Project Description

> Copy the text in the first block into your repository's **About → Description** field on GitHub.
> The rest of this file can be used as a GitHub-ready project showcase.

## Short description (GitHub About)

```text
Kamal Hair Cutting — full-stack barbershop booking and shop management. Real-time queue, online appointments, barber profiles, payments, admin dashboard, bilingual English/नेपाली UI. Built with React, TypeScript, Vite, Tailwind CSS and Express.
```

**Suggested topics:** `barbershop` `appointment-booking` `queue-management` `react` `typescript` `vite` `tailwindcss` `express` `fullstack` `nepal`

---

<p align="center">
  <img src="../public/assets/aistudio/Kamal_Hair_Cutting_Barber_Emblem_29130a81.png" width="120" alt="Kamal Hair Cutting emblem" />
</p>

# Kamal Hair Cutting

A clean, real-time web application for a barbershop in Sanibheri–Simli, Rukum West, Nepal. Customers can explore services and hairstyles, pick a barber, book or reschedule appointments, and watch the live queue. Staff get a dedicated admin portal for the full day-to-day operation of the shop.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)

## What it does

**For customers**
- Browse the shop, services, hairstyles, team, gallery, offers, and contact details.
- Switch between English and नेपाली, with light and dark themes.
- Book an appointment, choose a barber, reschedule, or cancel.
- See live queue changes instantly using Server-Sent Events.
- Track appointments, payments, and notifications from a personal dashboard.
- Sign in with email/password or Google (when OAuth credentials are configured).

**For administrators**
- Full-screen admin portal at `/admin` with a professional, theme-aware interface.
- Manage appointments, the live queue, payments, and refunds.
- Full CRUD for services, hairstyles, barbers, offers, reviews, and gallery items.
- Control barber photo visibility, shop hours, holidays, and blocked slots.
- Export a JSON backup of shop data.

## Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Express 4 · lucide-react · chart.js · Server-Sent Events · JSON file storage.

## Screenshots

![Kamal Hair Cutting interface preview 1](../public/assets/aistudio/image_b4909769.png)

*Interface preview 1*

![Kamal Hair Cutting interface preview 2](../public/assets/aistudio/image_c4020200.png)

*Interface preview 2*

![Kamal Hair Cutting interface preview 3](../public/assets/aistudio/image_1c63cb51.png)

*Interface preview 3*

![Kamal Hair Cutting interface preview 4](../public/assets/aistudio/image_52b9e382.png)

*Interface preview 4*

## Quick start

```bash
git clone https://github.com/USERNAME/kamal-hair-cutting.git
cd kamal-hair-cutting
npm install
cp .env.example .env      # Windows: Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:3000`. First-time admins can claim access at `http://localhost:3000/admin`.

See the root [`README.md`](../README.md) for full setup, environment variables, Google OAuth configuration, routes, and deployment notes.

## License

Add your license here (for example, MIT) if you want others to reuse or contribute to the project.
