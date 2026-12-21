/** 이미지 주소(objectURL 등)를 읽어 원본 크기를 알 수 있게 한다 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("image load"))
    img.src = src
  })
}
