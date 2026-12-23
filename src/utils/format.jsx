import React from 'react'

/**
 * Parses simple Markdown-like syntax (**bold**, *italic*, __bold__, _italic_)
 * and converts line breaks into <br /> elements.
 * 
 * @param {string} text The raw text to format.
 * @param {number} [maxLength] Optional maximum length to truncate text.
 * @returns {React.ReactNode} React elements representing the formatted text.
 */
export function formatMarkdown(text, maxLength = null) {
  if (!text) return null

  // Clean double-escaped newlines from legacy database entries (e.g. \\n -> \n)
  let cleanText = String(text).replace(/\\+n/g, '\n')
  
  if (maxLength && cleanText.length > maxLength) {
    cleanText = cleanText.substring(0, maxLength) + '...'
  }

  return cleanText.split('\n').map((line, lineIdx, lineArr) => {
    // Handling sizes / headings (## or ###)
    let isHeading = 0;
    let lineContent = line;
    
    if (line.startsWith('### ')) {
      isHeading = 3;
      lineContent = line.substring(4);
    } else if (line.startsWith('## ')) {
      isHeading = 2;
      lineContent = line.substring(3);
    } else if (line.startsWith('# ')) {
      isHeading = 1;
      lineContent = line.substring(2);
    }

    const parts = []
    
    // Match bold (**...** or __...__) and italic (*...* or _..._)
    const regex = /(\*\*.*?\*\*|__.*?__|\*.*?\*|_.*?_)/g
    let match
    let lastIndex = 0

    while ((match = regex.exec(lineContent)) !== null) {
      const matchIndex = match.index
      const matchText = match[0]

      // Add plain text preceding the match
      if (matchIndex > lastIndex) {
        parts.push(lineContent.substring(lastIndex, matchIndex))
      }

      if ((matchText.startsWith('**') && matchText.endsWith('**')) || 
          (matchText.startsWith('__') && matchText.endsWith('__'))) {
        const content = matchText.slice(2, -2)
        // Check if there is italic nesting inside bold, e.g. *italic* or _italic_
        if ((content.startsWith('*') && content.endsWith('*')) || 
            (content.startsWith('_') && content.endsWith('_'))) {
          parts.push(
            <strong key={matchIndex}>
              <em>{content.slice(1, -1)}</em>
            </strong>
          )
        } else {
          parts.push(<strong key={matchIndex}>{content}</strong>)
        }
      } else if ((matchText.startsWith('*') && matchText.endsWith('*')) || 
                 (matchText.startsWith('_') && matchText.endsWith('_'))) {
        const content = matchText.slice(1, -1)
        parts.push(<em key={matchIndex}>{content}</em>)
      }

      lastIndex = regex.lastIndex
    }

    // Add remaining plain text in the line
    if (lastIndex < lineContent.length) {
      parts.push(lineContent.substring(lastIndex))
    }

    const finalContent = parts.length > 0 ? parts : lineContent;

    if (isHeading === 1) {
      return <h2 key={lineIdx} style={{ marginTop: '0.5em', marginBottom: '0.5em' }}>{finalContent}</h2>;
    } else if (isHeading === 2) {
      return <h3 key={lineIdx} style={{ marginTop: '0.5em', marginBottom: '0.5em' }}>{finalContent}</h3>;
    } else if (isHeading === 3) {
      return <h4 key={lineIdx} style={{ marginTop: '0.5em', marginBottom: '0.5em' }}>{finalContent}</h4>;
    }

    return (
      <React.Fragment key={lineIdx}>
        {finalContent}
        {lineIdx < lineArr.length - 1 && <br />}
      </React.Fragment>
    )
  })
}

/**
 * Helper to insert formatting characters around selected text in a textarea
 */
export function handleTextareaFormatting(fieldId, type, setFormData) {
  const textarea = document.getElementById(fieldId)
  if (!textarea) return

  const start = textarea.selectionStart
  const end = textarea.selectionEnd
  const text = textarea.value
  const selectedText = text.substring(start, end)
  
  let formattedText = ''
  let cursorOffset = 0
  
  if (type === 'bold') {
    formattedText = `**${selectedText}**`
    cursorOffset = 2
  } else if (type === 'italic') {
    formattedText = `*${selectedText}*`
    cursorOffset = 1
  } else if (type === 'h2') {
    // Check if line start
    const beforeCursor = text.substring(0, start)
    const isLineStart = beforeCursor === '' || beforeCursor.endsWith('\n')
    formattedText = isLineStart ? `## ${selectedText}` : `\n## ${selectedText}`
    cursorOffset = isLineStart ? 3 : 4
  } else if (type === 'h3') {
    const beforeCursor = text.substring(0, start)
    const isLineStart = beforeCursor === '' || beforeCursor.endsWith('\n')
    formattedText = isLineStart ? `### ${selectedText}` : `\n### ${selectedText}`
    cursorOffset = isLineStart ? 4 : 5
  }

  const newValue = text.substring(0, start) + formattedText + text.substring(end)
  
  setFormData(prev => ({ ...prev, [fieldId]: newValue }))

  // Restore cursor position and selection
  setTimeout(() => {
    textarea.focus()
    if (selectedText) {
      textarea.setSelectionRange(start + cursorOffset, start + cursorOffset + selectedText.length)
    } else {
      textarea.setSelectionRange(start + cursorOffset, start + cursorOffset)
    }
  }, 0)
}

/**
 * Visual formatting toolbar component
 */
export function FormattingToolbar({ fieldId, onFormat }) {
  return (
    <div className="formatting-toolbar">
      <button
        type="button"
        className="btn-format"
        onClick={() => onFormat('bold')}
        title="Negrito"
        style={{ fontWeight: 'bold' }}
      >
        B
      </button>
      <button
        type="button"
        className="btn-format"
        onClick={() => onFormat('italic')}
        title="Itálico"
        style={{ fontStyle: 'italic' }}
      >
        I
      </button>
      <div className="format-divider" style={{ display: 'inline-block', width: '1px', height: '20px', background: '#ccc', margin: '0 8px', verticalAlign: 'middle' }}></div>
      <button
        type="button"
        className="btn-format"
        onClick={() => onFormat('h2')}
        title="Título Grande"
        style={{ fontWeight: 'bold', fontSize: '1.2em' }}
      >
        T1
      </button>
      <button
        type="button"
        className="btn-format"
        onClick={() => onFormat('h3')}
        title="Título Médio"
        style={{ fontWeight: 'bold', fontSize: '1.1em' }}
      >
        T2
      </button>
      <span className="formatting-tip">Selecione texto e clique nos botões para formatar</span>
    </div>
  )
}

