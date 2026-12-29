// jsdom does not implement modal dialogs. The real behaviour is covered by the Playwright run.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}

HTMLDialogElement.prototype.close = function () {
  this.open = false
}

// Nor pointer capture. That too is covered by the Playwright run.
Element.prototype.setPointerCapture = () => undefined
