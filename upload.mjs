import { chromium } from 'playwright';
import fs from 'node:fs';
import { google } from 'googleapis';

const slot = process.env.SLOT || 'morning';

const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']
});
const context = await browser.newContext({
  acceptDownloads: true,
  viewport: { width: 1280, height: 1920 }
});
const page = await context.newPage();

await page.goto(`http://127.0.0.1:8080/index.html?slot=${slot}`);
await page.click('#btnRecord');

const download = await page.waitForEvent('download', { timeout: 120000 });
const videoPath = `./${download.suggestedFilename()}`;
await download.saveAs(videoPath);

const meta = await page.evaluate(() => window.exportedShort);
await browser.close();

const auth = new google.auth.OAuth2(
  process.env.YT_CLIENT_ID,
  process.env.YT_CLIENT_SECRET
);
auth.setCredentials({ refresh_token: process.env.YT_REFRESH_TOKEN });

const youtube = google.youtube({ version: 'v3', auth });
const res = await youtube.videos.insert({
  part: ['snippet', 'status'],
  requestBody: {
    snippet: {
      title: meta.title,
      description: meta.description,
      tags: meta.tags,
      categoryId: '17'
    },
    status: {
      privacyStatus: 'public',
      selfDeclaredMadeForKids: false
    }
  },
  media: { body: fs.createReadStream(videoPath) }
});

console.log('Short publié ! ID :', res.data.id);
