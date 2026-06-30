import { LightningElement } from 'lwc';
import { loadStyle } from 'lightning/platformResourceLoader';
import BUNDLE from '@salesforce/resourceUrl/SmartTeachSupportUI';

const SCRIPT_ID = 'sts-support-bundle-script';

export default class SmartTeachSupport extends LightningElement {
    _loaded = false;

    renderedCallback() {
        if (this._loaded) return;
        this._loaded = true;

        // Style still goes through loadStyle -- safe under LWS.
        loadStyle(this, BUNDLE + '/styles.css').catch(err => {
            // eslint-disable-next-line no-console
            console.error('[SmartTeach] style load failed', err);
        });

        // Inject the bundle as a normal <script> tag so it runs in the host
        // page context, NOT LWS-sandboxed. This is the only way to expose
        // window.SmartTeachSupport to the LWC.
        if (document.getElementById(SCRIPT_ID)) {
            this._tryMount();
            return;
        }

        const s = document.createElement('script');
        s.id = SCRIPT_ID;
        s.src = BUNDLE + '/smartteach-support.bundle.js?v=' + Date.now();
        s.async = false;
        s.onload = () => {
            // eslint-disable-next-line no-console
            console.log('[SmartTeach] page-script loaded');
            this._tryMount();
        };
        s.onerror = (e) => {
            // eslint-disable-next-line no-console
            console.error('[SmartTeach] page-script failed to load', e);
        };
        document.head.appendChild(s);
    }

    _tryMount() {
        const sts = window.SmartTeachSupport;
        if (sts && typeof sts.mount === 'function') {
            try {
                sts.mount(document.body);
            } catch (err) {
                // eslint-disable-next-line no-console
                console.error('[SmartTeach] mount threw', err);
            }
        } else {
            // eslint-disable-next-line no-console
            console.error('[SmartTeach] page script ran but window.SmartTeachSupport missing.');
        }
    }
}