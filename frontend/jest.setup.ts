import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "node:util";

// react-router uses TextEncoder, which jsdom doesn't provide.
Object.assign(globalThis, { TextEncoder, TextDecoder });

// jsdom doesn't implement <dialog>.showModal()/close() yet; enough of them for our modals.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
