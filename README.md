# Portfolio

🔗 **[elouennael19-dev.github.io/Portfolio](https://elouennael19-dev.github.io/Portfolio/)**

Site statique (HTML, CSS, JavaScript vanilla) hébergé sur GitHub Pages.

## Structure

```
index.html      → page unique : nav, hero, about, projets, outside school, skills, footer/contact
style.css       → styles (variables en haut du fichier)
script.js       → menu mobile, apparition au scroll, année du footer
assets/img/     → images
assets/docs/    → CV (cv.pdf)
resume.html     → page CV avec bouton retour ; aperçu = assets/img/cv-preview.webp
                  (si cv.pdf change : pdftoppm -png -r 200 -singlefile assets/docs/cv.pdf /tmp/cv && cwebp -q 88 -resize 1600 0 /tmp/cv.png -o assets/img/cv-preview.webp)
```
