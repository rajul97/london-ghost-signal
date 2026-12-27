<div align="center">

# London: Ghost Signal

My cybersecurity portfolio as a 3D game. Walk a rainy night-time London street, enter buildings and complete missions to explore my SOC lab, ThreatIQ, experience and certifications.

### [Play it live](https://rajul97.github.io/london-ghost-signal/)

![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-build-646CFF?style=flat-square&logo=vite&logoColor=white)
![GLTF](https://img.shields.io/badge/Models-glTF_2.0-87C540?style=flat-square)
![Pages](https://img.shields.io/badge/Hosted_on-GitHub_Pages-222222?style=flat-square&logo=githubpages&logoColor=white)

<img src="img/og.jpg" alt="Night-time London street in the 3D portfolio" width="90%"/>

</div>

---

## What you can do

- Explore a wet night-time London street in third person, with Routemaster buses, black cabs, a red phone box, Tower Bridge and the Thames
- Run a Signal Scan to find four rogue Wi-Fi access points, then knock each one offline in a frequency-matching game
- Drive the black cab. Other traffic brakes for you
- Jump, splash through puddles, and switch between rain, storm and a clear night
- Complete missions that lead to each project, with a mission list, minimap and on-screen prompts
- Open in-world terminals that show project details, lab screenshots (Wazuh, Splunk) and certifications
- Fast travel between locations or take the guided tour
- Change the mood: lo-fi, synthwave or ambient music, rain and rain sound, visual effects, photo mode
- Play anywhere: keyboard on desktop, virtual joystick on mobile
- Pick a graphics level in settings (Low, Medium, High, Ultra) or leave it on automatic
- Simple mode: a plain, fast-loading text version of the portfolio for recruiters in a hurry
- Download my CV directly from the game

## Controls

| Key | Action |
|---|---|
| W A S D or arrows | Walk, or drive the cab |
| Shift | Run |
| Space | Jump, or handbrake in the cab |
| E | Interact, get in or out of the cab |
| F | Signal Scan |
| H | Cab horn |
| Drag | Look around |

## Under the hood

| Part | Detail |
|---|---|
| Rendering | Three.js (WebGL), glTF models via `GLTFLoader`, animated character |
| Graphics layer | `src/`: HDR pipeline with bloom and filmic grading, planar reflections on the road and river, shader-drawn buildings and paving, soft shadows, automatic resolution |
| Build | Vite production bundle (hashed assets in `assets/`) |
| Assets | ~11 MB of `.glb` models, ~5 MB of audio, loaded behind a progress screen |
| Hosting | GitHub Pages straight from `main` (`.nojekyll`) |
| SEO / sharing | Open Graph and Twitter card tags with a preview image |

## Repository layout

```
london-ghost-signal/
├── index.html          entry point and UI overlays
├── assets/             compiled game (JS and CSS)
├── src/                graphics and gameplay layer, plain ES modules, no build step
├── tools/              patch_bundle.py adds the hooks `src/` needs to a fresh game build
├── models/             city, vehicles, characters (glTF binary)
├── audio/              lofi · synthwave · ambient
├── img/                preview and lab screenshots
└── Rajul_Gupta_CV.pdf
```

This repository holds the built site. To run it locally, serve the folder over HTTP (modules and models do not load from `file://`):

```bash
git clone https://github.com/rajul97/london-ghost-signal.git
cd london-ghost-signal
python -m http.server 8000     # open http://localhost:8000
```

## Related

- Classic portfolio: [rajul97.github.io](https://rajul97.github.io/)
- Featured projects: [ThreatIQ](https://github.com/rajul97/ThreatIQ) · [Home SOC Lab](https://github.com/rajul97/home-soc-lab)

---

<div align="center">

[Rajul Gupta](https://github.com/rajul97) · SOC Analyst · London · [LinkedIn](https://linkedin.com/in/rajulgupta-cybersecurity/)

</div>
