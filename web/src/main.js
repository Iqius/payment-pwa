import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";

import "./assets/css/pwa.css";
import "./assets/css/form-mobile.css";
import "./assets/css/mobile-app.css";
import "./assets/css/bukti.css";
import "./assets/css/approval.css";
import "./assets/css/approval-baru.css";

createApp(App).use(router).mount("#app");
