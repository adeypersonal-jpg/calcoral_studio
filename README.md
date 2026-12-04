# Calcoral Studio

A customizable calculator that runs in the browser, built with plain HTML, CSS and JavaScript. It has three modes: Standard, Scientific and Calculus.

**[Live demo](https://adeypersonal-jpg.github.io/calcoral_studio/)**

## Main look

<img src="https://github.com/user-attachments/assets/cd26e3cf-953f-492d-8e1e-d9dc5dc0ebf5" alt="Main look" width="800">

## Screenshots

| Standard | Standard (custom theme) |
|:---:|:---:|
| <img src="https://github.com/user-attachments/assets/fffdf76a-da7b-46be-836f-e1f6c6b4928d" width="300"> | <img src="https://github.com/user-attachments/assets/8542091b-dd21-43e7-8767-c48667eddcd2" width="300"> |

| Scientific | Calculus |
|:---:|:---:|
| <img src="https://github.com/user-attachments/assets/8d959ac4-77a6-4266-aa2b-e093306172eb" width="380"> | <img src="https://github.com/user-attachments/assets/01b8112f-b698-4c17-96ce-43cb63c93de1" width="380"> |

| Draw toolbar | Customize panel |
|:---:|:---:|
| <img src="https://github.com/user-attachments/assets/52356fb9-b261-4e68-969d-f0f9d86748b9" width="380"> | <img src="https://github.com/user-attachments/assets/78f0df87-a414-45af-b7e6-fd0c367e697f" width="120"> |

## Features

- **Three calculator modes** from the ☰ menu: Standard, Scientific, Calculus
- **Scientific:** trig and inverse trig, log, ln, powers, roots, factorial, DEG / RAD / GRAD
- **Calculus:** symbolic derivative, numeric integral, limit
- **Windows-style window:** drag, resize, maximize, snap to half or quarter screen, minimize
- **Customizable:** button colours, calculator colours, background image with darkness slider
- **Draw mode:** pen and eraser, undo, save as PNG
- **Keyboard support** in every mode

## Keyboard shortcuts

| Key | Action |
|---|---|
| `0-9` `.` | Numbers |
| `+` `-` `*` `/` | Operators |
| `Enter` | Equals |
| `Backspace` | Delete |
| `Esc` | Clear |
| `Ctrl+Z` | Undo drawing |

## Run locally

Download all files into one folder and open `index.html` in a browser.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `style.css` | Styling and themes |
| `script.js` | Standard calculator, window manager, drawing, settings |
| `modes.js` | Scientific and Calculus modes, menu |
| `engine.js` | Math engine (parser, derivative, integral, limit) |
