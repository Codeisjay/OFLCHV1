# UI Debug Checklist

## Step 1: Browser Console Check
1. Open browser at `http://10.90.241.145:3000`
2. Press `F12` to open DevTools
3. Go to **Console** tab
4. Look for any **RED error messages** (not warnings)
5. Share any errors with me

## Step 2: Visual Inspection
After joining the chat, check:
- [ ] Header displays: "💬 LAN Chat" with "Connected" status
- [ ] User avatar shows in top-right with initial letter
- [ ] Left panel shows "👥 People" with user count badge
- [ ] Search box is visible and functional
- [ ] Other users appear in list with colored avatars
- [ ] Chat content area shows "No conversation selected" message
- [ ] Clicking a user loads their chat window

## Step 3: Avatar Verification
1. Right-click in left panel → "Inspect Element"
2. Find a `.user-item-avatar` element
3. In the Styles tab, you should see:
   - `background: linear-gradient(135deg, #007bff 0%, ...)`
   - A letter inside (like "A", "B", etc.)
4. If avatars are missing background or text, let me know

## Step 4: Message Display
1. Send a message from one user
2. Switch to another user in same browser
3. Send a message back
4. Check if messages appear with:
   - Sender name (for received messages)
   - Message text
   - Timestamp
   - Proper styling

## Step 5: Responsive Design
1. Resize browser window to test breakpoints:
   - Full width (desktop) - Users panel = 300px
   - Medium width (tablet, ~768px) - Users panel narrower
   - Small width (mobile, ~480px) - Users panel = 70px (icons only)

## Step 6: Network Issues
1. Open DevTools → Network tab
2. Look for failed requests (red icons)
3. Check that style.css loads correctly
4. Share any failed network requests

## What to Report
If you find an issue, please provide:
- Screenshot of the problem
- Browser DevTools Console output
- Browser and OS you're using
- Step-by-step to reproduce the issue
