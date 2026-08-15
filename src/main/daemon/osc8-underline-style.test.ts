// Guards the xterm/headless patch that stops an OSC 8 URL id from forcing an
// underline (config/patches/@xterm__headless + @xterm__xterm). Without it a
// hyperlinked cell reports isUnderline() === 1 and a DASHED style it never
// received, so every OSC 8 link renders dashed regardless of its SGR. A future
// xterm bump that drops the patch fails here loudly.
import './xterm-env-polyfill'
import { describe, expect, it } from 'vitest'
import { Terminal } from '@xterm/headless'

type ExtendedCell = { extended?: { urlId?: number; underlineStyle?: number } }

// xterm UnderlineStyle enum values.
const NONE = 0
const SINGLE = 1
const DASHED = 5

function write(terminal: Terminal, data: string): Promise<void> {
  return new Promise((resolve) => terminal.write(data, () => resolve()))
}

function cellAt(terminal: Terminal, col: number) {
  const cell = terminal.buffer.active.getLine(0)?.getCell(col)
  if (!cell) {
    throw new Error(`no cell at column ${col}`)
  }
  return cell as NonNullable<typeof cell> & ExtendedCell
}

describe('OSC 8 hyperlink underline style', () => {
  it('does not force an underline on a link cell that carries no SGR', async () => {
    const terminal = new Terminal({ cols: 40, rows: 3, allowProposedApi: true })
    await write(terminal, '\x1b]8;;https://example.com\x1b\\link\x1b]8;;\x1b\\')
    const cell = cellAt(terminal, 0)
    expect(cell.extended?.urlId).toBeGreaterThan(0)
    expect(cell.isUnderline()).toBe(0)
    expect(cell.extended?.underlineStyle).toBe(NONE)
  })

  it('honors an explicit SGR underline inside a link', async () => {
    const terminal = new Terminal({ cols: 40, rows: 3, allowProposedApi: true })
    await write(terminal, '\x1b]8;;https://example.com\x1b\\\x1b[4munder\x1b[0m\x1b]8;;\x1b\\')
    const cell = cellAt(terminal, 0)
    expect(cell.extended?.urlId).toBeGreaterThan(0)
    expect(cell.isUnderline()).toBeTruthy()
    expect(cell.extended?.underlineStyle).toBe(SINGLE)
  })

  it('reports the SGR-declared dashed style inside a link', async () => {
    const terminal = new Terminal({ cols: 40, rows: 3, allowProposedApi: true })
    await write(terminal, '\x1b]8;;https://example.com\x1b\\\x1b[4:5mdash\x1b[0m\x1b]8;;\x1b\\')
    const cell = cellAt(terminal, 0)
    expect(cell.extended?.underlineStyle).toBe(DASHED)
  })
})
