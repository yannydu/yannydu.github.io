# yannydu.github.io

Danny Yu's portfolio, laid out as a Unix manual page: <https://yannydu.github.io>

Plain HTML, CSS and JavaScript. There is no build step; GitHub Pages serves the
`main` branch as it is.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The resume page. `reader.js` fills it from `resume/resume.json` and `content.js`. |
| `projects/*.html` | One page per project: what it is, numbers, milestones, decisions, dev log. |
| `shell.html` | The same content as a terminal you can type into (`terminal.js`). |
| `resume/` | Typst sources and the two PDFs built from `resume.json`. |
| `impact.json` | Usage figures, refreshed weekly by `scripts/impact-summary.py` and `.github/workflows/impact.yml`. |
| `themes.js`, `styles.css`, `readability.css`, `project.css`, `shell.css` | Colour themes and styles. |
| `404.html`, `robots.txt`, `sitemap.xml` | Not-found page and search-engine files. |

## Run it locally

```sh
python3 -m http.server 8765
```

Open <http://localhost:8765>. The page fetches `resume.json`, so opening
`index.html` straight from disk will not work.

## Change the resume

Edit `resume/resume.json`; the web page and both PDFs read from it. Then rebuild
the PDFs (Typst 0.15 or later), and check each is still one page:

```sh
cd resume
typst compile --pdf-standard ua-1 dev.typ Danny_Yu_Resume.pdf
typst compile --pdf-standard ua-1 qa.typ Danny_Yu_Resume_SDET.pdf
```

A bullet's closing "As of Mon. YYYY: ..." sentence prints in the PDF only. On
the web page the Projects section shows those figures, from `content.js`.

## Accessibility

The target is WCAG 2.2 level AA for the site and PDF/UA-1 for the resume PDFs.
