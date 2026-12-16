# Chrome and Edge importer

1. Build DrapeFree, run npm start and open http://127.0.0.1:4173/ to verify the regular fitting room works.
2. Open chrome://extensions or edge://extensions and enable Developer mode. Choose **Load unpacked** and select this extension folder. Use the trusted source checkout. No extension store account is needed.
3. Right-click a permitted product image on an HTTPS page and choose **Try on with DrapeFree**. The new loopback tab shows an import dialog. Review the cutout, set a category and confirm **Add & try on**. To transfer to Studio on port 4174, use a backup or download the selected garment.
4. If the store blocks cross-origin reads, the file is too large, access requires cookies, the URL redirects, or the image uses an unsupported format, import a locally saved, permitted PNG, JPG or WebP instead. Respect image rights and store terms. Do not bypass controls.

The extension registers a context menu. It has no shopping-site host permissions and runs a receiving script only on 127.0.0.1, restricted in code to the local fitting room. The source URL stays in extension session storage until consumed, replaced or the browser closes. A one-use token expires after a minute. Only the token travels in the local tab fragment. The extension requests the chosen image from its origin without credentials or referrer. That host sees a network request including your IP. This operation requires connectivity. No personal fitting photo is sent to the store. Remove the extension from the extensions page to uninstall it.

Automated checks cover import validation and message handling separately. Retailer behavior, interactive extension menus and Edge installation need direct browser testing.
