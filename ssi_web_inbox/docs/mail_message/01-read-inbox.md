# Read Inbox Messages

> **Module:** `ssi_web_inbox`\
> **Model:** `mail.message`\
> **Menu:** Discuss\
> **Actor:** user in group _Internal User_

## Pre-Condition

- **Data:** At least one unread message is in the **Inbox** mailbox of the user, that is
  a message whose notification is handled in Odoo.
- **Access:** User is an internal user.

## Flow

1. Open the **Discuss** menu.
2. In the **Inbox** mailbox, find the unread message. Each message is one row, and an
   unread row is shown in bold.
3. Click the message row.

## Post-Condition

- The full message is displayed under the row.
- The row is no longer bold, because the message is now marked as read.
- The message stays in the **Inbox** mailbox.
