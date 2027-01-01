import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Underline } from "@tiptap/extension-underline"
import { TextAlign } from "@tiptap/extension-text-align"
import { Link } from "@tiptap/extension-link"
import { Image } from "@tiptap/extension-image"
import { TextStyle } from "@tiptap/extension-text-style"
import { Color } from "@tiptap/extension-color"
import { useEffect, useState } from "react"
import { EditorToolbar } from "./EditorToolbar"
import toast from "@/common/lib/toast"
import { fileService, type FileType } from "@/common/services/fileService"
import "./editor.css"

interface EditorProps {
  value?: string
  onChange?: (html: string) => void
  imageUploadType: FileType
  /** 읽기 전용 — 본문 편집·툴바·HTML 모드 전부 막는다 */
  disabled?: boolean
}

export default function Editor(props: EditorProps) {
  const { value = "", onChange, imageUploadType, disabled = false } = props
  const [isHtmlMode, setIsHtmlMode] = useState(false)
  const [htmlValue, setHtmlValue] = useState(value)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
      }),
      Underline,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-sz-accent-500 underline cursor-pointer",
        },
      }),
      Image.configure({
        inline: true,
        allowBase64: true,
        HTMLAttributes: {
          class: "max-w-full h-auto cursor-pointer",
        },
      }),
      TextStyle,
      Color,
    ],
    content: value,
    editable: !disabled,
    editorProps: {
      attributes: {
        // 시안 `.editor-body` — 13px · n-900 · 줄간격 1.65 · 패딩 12/14(typography 플러그인이 없어 prose는 효과가 없었다)
        class:
          "min-h-[160px] px-3.5 py-3 text-[13px] leading-[1.65] text-sz-n-900 focus:outline-none",
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      onChange?.(html)
      setHtmlValue(html)
    },
  })

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value)
      setHtmlValue(value)
    }
  }, [editor, value])

  /*
    잠금은 CSS(pointer-events)로 못 막는다 — 본문이 contenteditable이라
    마우스만 막히고 Tab으로 들어가면 그대로 타이핑된다.
    Tiptap의 editable을 직접 꺼야 실제로 입력이 차단된다.
  */
  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [editor, disabled])

  const handleHtmlChange = (newHtml: string) => {
    setHtmlValue(newHtml)
    if (editor) {
      editor.commands.setContent(newHtml)
      onChange?.(newHtml)
    }
  }

  /**
   * 사진 여러 장 한 번에 올리기(AK-119) — 파일 이름 순서(1, 2, 10)로 커서 자리에 이어 넣는다.
   * 다 올라간 뒤 한 번에 넣어 올라가는 속도와 순서가 섞이지 않는다. 일부가 실패하면 올라간 것은 넣고
   * 실패한 파일 이름을 알려 준다.
   */
  const insertImages = async (files: ReadonlyArray<File>) => {
    if (!editor || files.length === 0) return
    const sorted = [...files].sort((a, b) =>
      a.name.localeCompare(b.name, "ko", { numeric: true })
    )
    const results = await Promise.allSettled(
      sorted.map(file =>
        fileService.upload(file, imageUploadType, { suppressErrorToast: true })
      )
    )
    const images = results.flatMap(result =>
      result.status === "fulfilled"
        ? [{ type: "image", attrs: { src: result.value.imageUrl } }]
        : []
    )
    const failed = sorted.filter((_, i) => results[i].status === "rejected")

    if (images.length > 0 && !editor.isDestroyed) {
      editor.chain().focus().insertContent(images).run()
    }
    if (failed.length > 0) {
      toast.error(
        failed.length === 1
          ? "이미지를 올리지 못했어요"
          : `이미지 ${failed.length}장을 올리지 못했어요`,
        { description: failed.map(file => file.name).join(", ") }
      )
    }
  }

  const handleImageUpload = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = "image/*"
    input.multiple = true
    input.onchange = () => void insertImages(Array.from(input.files ?? []))
    input.click()
  }

  if (!editor) {
    return null
  }

  return (
    // 시안 `.editor-wrap` / `.editor-wrap.disabled` — 6px 라운드 + n-300 테두리
    <div
      className={`overflow-hidden rounded-[6px] border border-sz-n-300 ${
        disabled ? "bg-sz-n-50 [&_.ProseMirror]:text-sz-n-500" : ""
      }`}
    >
      {/* 툴바는 잠금 시 클릭만 막으면 된다(포커스 대상이 아니라 버튼뿐) */}
      <div className={disabled ? "pointer-events-none opacity-60" : ""}>
        <EditorToolbar
          editor={editor}
          isHtmlMode={isHtmlMode}
          onToggleHtmlMode={() => setIsHtmlMode(!isHtmlMode)}
          onImageUpload={handleImageUpload}
        />
      </div>

      {isHtmlMode ? (
        // HTML 모드 — 디자인시스템에 코드 입력칸 정의가 없어 입력칸 서체(Pretendard 13px)를 그대로 쓴다(11-20 사용자 결정)
        <textarea
          value={htmlValue}
          onChange={e => handleHtmlChange(e.target.value)}
          disabled={disabled}
          className="block min-h-[160px] w-full resize-y px-3.5 py-3 text-[13px] leading-[1.65] text-sz-n-900 placeholder:text-sz-n-400 focus:outline-none disabled:bg-sz-n-50 disabled:text-sz-n-500"
          placeholder="HTML 코드를 입력해 주세요"
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  )
}
