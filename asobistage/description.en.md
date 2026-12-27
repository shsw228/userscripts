Shows comments scrolling over the video while you watch an ASOBI STAGE archive, like on Niconico.

## Features

- **Scrolling comments**: change the text size, opacity, speed, and how much of the screen they cover.
- **Save comments** as JSON, CSV, or Niconico-style XML.
- **Floating window**: watch the video in a small window with the comments still on it.
- **Comment graph**: shows above the seek bar which parts have been collected and how many comments they have.
- **Player controls**: the control bar scales up on large screens, and can be moved below the video instead of covering it.
- **Resume**: starts from where you left off. Press "Start over" in the notice to go back to the beginning.
- **English and Japanese interface**: follows your browser's language by default.

The graph and resume can be turned off in the settings.

## Limitations

- Saving and the graph only cover comments from the parts you have played with the script running. A few may be missing even if you watch the whole video, because the site's own requests sometimes skip a second.
- When there are too many comments to fit, some do not scroll. They are still included in the saved file.
- Stamps appear as the text `[スタンプ]`.
- Live streams are not supported.
- It does not download video or remove DRM.
- Tested only in Chrome with Tampermonkey. In Chrome, you need to turn on "Allow User Scripts" on Tampermonkey's extension details page.

## Data

The script reads the comments the page already receives and never contacts the server itself. When it resumes playback, the page makes the same requests as when you seek by hand.

Comments and playback positions are stored in your browser. "Delete" removes the comments, and clearing the site's data removes both.

Saved files contain other viewers' display names and comments, so please don't repost them.

This is an unofficial script, not affiliated with ASOBI STAGE or Bandai Namco.
