// Every page of cryptograss.live loads this: its styles and the menu.
// (Bootstrap first, so the site's own sheets have the last word.)
import 'bootstrap/dist/css/bootstrap.min.css';
import '../styles/styles-common.css';
import '../styles/site.css';
import * as popper from 'popper.js';
import { Dropdown } from 'bootstrap';
import * as bootstrap from 'bootstrap';
console.log("Here's some things");
console.log(popper);
console.log(Dropdown);

// index.js -> bundle.js

document.addEventListener('DOMContentLoaded', function () {

    // The menu, on a phone: one button, and the list behind it.
    const toggle = document.querySelector('.cg-nav-toggle');
    if (toggle) {
        toggle.addEventListener('click', function () {
            const open = toggle.closest('.cg-nav').classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    }
});
