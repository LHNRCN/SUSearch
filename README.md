# Taught By

Search who has taught each undergraduate course in Sabancı University's Faculty of Engineering and Natural Sciences (FENS), and every course an instructor has given, term by term since Fall 1999.

- **Courses:** find a course by code or name. Its page shows everyone who has taught it, then the instructors year by year. Pick an instructor to see only the terms they taught that course.
- **Instructors:** find a person by name. Their page shows every course they have taught, then their courses year by year. Pick a course to see only the terms they taught it.

Search ignores Turkish accents, so `yanikoglu` finds Yanıkoğlu. Press `/` to jump to the search box and Enter to open the first result.

## Put it on GitHub Pages

1. Create a repository on GitHub and upload everything in this folder. `index.html` must be at the top level of the repository.
2. Open **Settings**, then **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then the `main` branch and the `/ (root)` folder, and save.
4. After a minute or two the site is at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

There is nothing to install or build. To try it on your computer first, double-click `index.html`.

## Update the data

The site shows a saved copy of the catalog. To refresh it when a new term is announced, run this with Python 3.8 or newer, then commit the changed `data/catalog.js`:

```bash
python3 scripts/update_data.py
```

It reads every term again and takes under a minute. If a page cannot be read, or there are fewer terms than before, it stops and leaves the current data as it is.

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The site |
| `data/catalog.js` | The course data |
| `scripts/update_data.py` | Rebuilds the course data |
| `fonts/` | Sofia Sans, under the SIL Open Font License (`fonts/OFL.txt`) |
| `favicon.svg` | The browser tab icon |

## About the data

- The source is the university's [public course catalog](https://suis.sabanciuniv.edu/prod/sabanci_www.p_faculty_course_catalog?coll_code=E&levl_code=UG&lang=eng&source_page=www&dept_code=&term_code=202602). It names instructors per course, not per section.
- Only FENS undergraduate courses are included. Graduate courses and other faculties are not.
- A few course codes were renamed or reused over the years. The site shows the name used in each term.
- Instructors are matched by name, so two people with exactly the same name would appear as one.

This is an unofficial project and is not run by Sabancı University.
