# 3D and depth

- **Live 3D photo** #planned: hero photo pushes in slowly; foreground/background layers shift with the mouse. Works from a single Google photo (scale + parallax), no 3D model needed.
- **Touchable surface** #planned: ripple + spotlight follows the cursor across the hero.
- **3D card tilt** #live
- **Floating devices** #live: laptop + phone showcase on the home page, tilt, float, glow ring.
- **Gallery tunnel** #planned: screenshots of designs we've built spin past (home page, your work).
- **Cinematic scroll video** #live: `components/home/CinemaHero.tsx`. 320vh section, sticky canvas, 176 JPG frames in `/public/cinema` (15 fps, 1024 wide, ~5 MB) drawn by scroll progress. Poster first, rough pass (every 6th frame) then fill. Three text beats (closed → call → week fills) + CTAs at the end. Reduced motion = last frame, static.
  - Clip: Seedance 2.6, one continuous dolly-in, no cuts, empty left third for type. Swap: `ffmpeg -i clip.mp4 -vf "fps=15,scale=1024:-2:flags=lanczos" -q:v 5 public/cinema/f%03d.jpg` and update N.
