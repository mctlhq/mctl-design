/* @mctlhq/css 0.29.0 — apps-menu.js. */
// The Apps menu in the shared bar (.mx-head). The menu itself is a native
// popover and opens without this file; this adds what the browser leaves out:
// it closes when the page keeps the bar (a link to the page already open, Back)
// or when Tab leaves it, and keyboard focus survives the breakpoint that swaps
// the Apps button for the menu button.
//
// A classic script with no dependencies. Load it once per page, deferred, or
// import it for its side effect. It looks the bar up on every event, so it
// works for a bar rendered later, and does nothing outside a browser.
(function () {
  if (typeof document === 'undefined' || window.mxAppsMenu) return;
  window.mxAppsMenu = true;

  // The width at which ecosystem.css swaps the two buttons.
  var NARROW = '(max-width: 960px)';
  // By class: an account control in the bar may open a popover of its own.
  var BUTTON = '.mx-head :is(.mx-wide, .mx-menu)[popovertarget]';
  // The panel itself can take focus too, to be scrolled from the keyboard.
  var APPS = BUTTON + ', .mx-head .mx-picker, .mx-head .mx-picker *';
  var NAV = APPS + ', .mx-head .mx-links > *';

  function matches(target, selector) {
    return target instanceof Element && target.matches(selector);
  }

  function close() {
    document.querySelectorAll('.mx-head .mx-picker').forEach(function (menu) {
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
    });
  }

  // Capture: a router may stop the event before it bubbles up here. A middle
  // click opens the link in a new tab and arrives as auxclick; a right click
  // does too, and only opens the browser's own menu.
  function follow(event) {
    if (event.button === 2 || !(event.target instanceof Element)) return;
    if (event.target.closest('.mx-head .mx-picker a')) close();
  }
  document.addEventListener('click', follow, true);
  document.addEventListener('auxclick', follow, true);
  window.addEventListener('popstate', close);

  // Crossing the breakpoint hides the control in use, menu open or not. The
  // browser may drop focus from it before the query reports the change, so
  // remember it. Losing focus while still on screen is a real move away. The
  // button can also take focus before this script runs. A control that a
  // render has removed no longer counts.
  var inUse = matches(document.activeElement, NAV) ? document.activeElement : null;
  document.addEventListener('focusin', function (event) {
    inUse = matches(event.target, NAV) ? event.target : null;
    // Native light dismissal covers Escape and pointer clicks, but not Tab.
    if (!matches(event.target, APPS)) close();
  });
  // Tab can also leave the page for the browser's own controls. No focusin
  // follows then, unlike a switch to another window, which keeps the menu open.
  var tabbing = false;
  document.addEventListener(
    'keydown',
    function (event) {
      tabbing = event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey;
    },
    true,
  );
  document.addEventListener(
    'keyup',
    function () {
      tabbing = false;
    },
    true,
  );
  document.addEventListener('focusout', function (event) {
    if (event.target instanceof Element && event.target.getClientRects().length) inUse = null;
    if (tabbing && !event.relatedTarget && matches(event.target, APPS)) close();
    tabbing = false;
  });

  var narrow = window.matchMedia && window.matchMedia(NARROW);
  if (!narrow || !narrow.addEventListener) return;
  narrow.addEventListener('change', function () {
    var hadFocus = inUse && inUse.isConnected;
    close();
    if (!hadFocus) return;
    var button = Array.from(document.querySelectorAll(BUTTON)).find(function (item) {
      return item.getClientRects().length;
    });
    if (!button) return;
    button.focus({ preventScroll: true });
    // The bar is pinned while the button has keyboard focus, except in a window
    // too short for that. Only then does the page have to move.
    if (button.matches(':focus-visible')) button.scrollIntoView({ block: 'nearest' });
  });
})();
