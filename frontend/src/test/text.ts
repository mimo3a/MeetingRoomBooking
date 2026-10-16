/**
 * Textsuche über mehrere Kinder: findet das innerste Element, dessen ganzer Text `text` ist, auch
 * wenn er aus mehreren Elementen besteht (Werte in `<bdi>`, `JoinedValues`).
 */
export function wholeText(text: string) {
  return (_content: string, element: Element | null) =>
    element?.textContent === text &&
    [...element.children].every((child) => child.textContent !== text);
}
