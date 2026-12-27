Shows comments scrolling over the video while you watch an ASOBI STAGE archive, like on Niconico.

You can change the text size, opacity, speed, and how much of the screen comments cover. You can also save the comments as JSON, CSV, or Niconico-style XML, or open the video in a small floating window with the comments still on it.

## How to use

1. Install the script and open an archive page you have access to.
2. Press play. Two buttons appear at the bottom left of the page.
3. "Comment settings" opens the settings and the save button. "Floating window" opens the video in a small window.

The interface is available in English and Japanese. It follows your browser's language, and you can change it in the settings.

If nothing happens in Chrome, open Tampermonkey's extension details page and turn on "Allow User Scripts".

## Limitations

- Only comments from the parts you have played with the script running can be saved. A few may be missing even if you watch the whole video, because the site's own requests sometimes skip a second.
- When there are too many comments to fit, some are not shown. They are still included in the saved file.
- Stamps appear as the text `[スタンプ]`.
- Live streams are not supported.
- It does not download video or remove DRM.
- Tested only in Chrome with Tampermonkey.

## Data

The script reads the comments the page already receives. It sends no requests of its own. Comments are stored in your browser until you press "Delete" or clear the site's data.

Saved files contain other viewers' display names and comments, so please don't repost them.

This is an unofficial script, not affiliated with ASOBI STAGE or Bandai Namco.
