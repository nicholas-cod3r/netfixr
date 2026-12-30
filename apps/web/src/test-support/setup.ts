// jsdom does not implement pointer capture. The real behaviour is covered by the Playwright run.
Element.prototype.setPointerCapture = () => undefined
