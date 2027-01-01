# Create Chatwoot Configuration

> **Module:** `ssi_web_chatwoot`\
> **Model:** `chatwoot_configuration`\
> **Menu:** Settings > Technical > Chatwoot Configuration\
> **Actor:** Administrator

## Pre-Condition

- **Data:** The base URL and website token of the Chatwoot inbox are known.
- **Data:** No other active Chatwoot configuration exists for the same company.
- **Access:** User is in group _Chatwoot Configuration_ and can open the **Settings**
  app.
- **Config:** Developer mode is active, because the **Technical** menu is only shown in
  developer mode.

## Flow

1. Open the **Settings > Technical > Chatwoot Configuration** menu.
2. Click the **Create** button. **(16.0+: "New")**
3. Fill in the required fields:
   - **Name** _(required)_: Name of the configuration.
   - **Code** _(required)_: Unique identifier. Fill with `/` if no identifier is needed;
     the **Generate Code** button assigns one from the sequence template after the
     record is saved.
4. On the **Connection** tab, fill in:
   - **Base URL** _(required)_: Address of the Chatwoot instance.
   - **Website Token** _(required)_: Token of the Chatwoot inbox.
   - **Enable Identity Validation**: Identify the logged-in user to Chatwoot.
   - **HMAC Token**: Identity validation key, shown when identity validation is enabled.
5. On the **Widget** tab, adjust when needed:
   - **Widget Locale**, **Widget Position**, **Widget Type**, **Launcher Title**:
     Appearance of the widget.
   - **Company**: Company the configuration applies to.
   - **Allowed Groups**: Groups that see the support chat button. Leave empty to allow
     every internal user.
6. Click **Save**.

## Post-Condition

- A new Chatwoot configuration record is created.
- An active configuration enables the support chat button in the systray of the allowed
  users after the page is reloaded.
