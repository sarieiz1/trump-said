# טראמפ אמר
**הוא מכריז, אתם גוררים.** · רעיון ויצירה: שרי אייזנבך

משחק דפדפן סאטירי בעברית. ההכרזות מומצאות. במציאות פועלים לפי הנחיות פיקוד העורף בלבד.

## הרצה
אתר סטטי, בלי בנייה ובלי תלויות.

    npm start          # http://localhost:8080
    npm test           # בדיקות חוקים, הכרזות וגאומטריה
    npm run sim        # סימולציית איזון
    npm run e2e        # בדיקות דפדפן (דורש Playwright + Chromium)

סרטוני הפרומו נמצאים ב-`marketing/`, ונבנים מהמשחק עצמו: `node tools/promo/capture.cjs <dir>` ואז `node tools/promo/render.cjs <dir> <workdir>` (דורש Playwright ו-ffmpeg). לגרסה הרגועה מוסיפים בסוף הפקודה השנייה `sq-calm,v-calm`.

פרסום ב-GitHub Pages: ‏Settings ← Pages ← Deploy from a branch, תיקיית `/ (root)`.

## איפה משנים מה
| מה | קובץ |
|---|---|
| שם, סלוגן, קרדיט, הבהרה, זמנים, רמות | `src/config.js` |
| הכרזות, משפטי סיום ומעבר | `src/announcements.js` |
| מיקומי אזורים, פעילויות ודמויות רקע | `src/data/scenes.js` |
| חוקי המשחק (ללא תצוגה) | `src/core/` |
| ציור, דמות, טראמפ, פריסה | `src/view/` |
| סאונד (מסונתז בקוד) | `src/audio.js` |
| מונה GoatCounter (כניסות, התחלות, סיומים, שיתופים) | `src/stats.js`, כתובת ב-`src/config.js` |

מסמכים: [איזון ובדיקות](docs/BALANCE.md) · [מקורות ורישוי](docs/ASSETS.md) · [שפה חזותית](assets/STYLE.md)
