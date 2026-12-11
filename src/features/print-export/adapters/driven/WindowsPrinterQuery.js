// Adaptador (processo principal, Windows): consulta ao sistema o que o Electron não
// informa sobre as impressoras: qual é a padrão e quais papéis o driver oferece.
// Usa o PowerShell com System.Drawing.Printing. O nome da impressora vai por variável
// de ambiente, nunca interpolado no script.
import { win32 } from 'node:path';

const { join } = win32;

const SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Drawing
$result = @{ defaultPrinter = (New-Object System.Drawing.Printing.PrinterSettings).PrinterName; papers = $null }
$name = $env:IMPRIME_FACIL_PRINTER
if ($name) {
  $settings = New-Object System.Drawing.Printing.PrinterSettings
  $settings.PrinterName = $name
  if ($settings.IsValid) {
    $result.papers = @($settings.PaperSizes | ForEach-Object { @{ name = $_.PaperName; width = $_.Width; height = $_.Height } })
  }
}
ConvertTo-Json -InputObject $result -Compress -Depth 4
`;

const ENCODED_SCRIPT = Buffer.from(SCRIPT, 'utf16le').toString('base64');

/**
 * Caminho absoluto do PowerShell do sistema. Sem caminho, o Windows procuraria primeiro na
 * pasta atual (ex.: Downloads, de onde o .exe portátil costuma ser aberto).
 */
export const powershellPath = (env = process.env) =>
  join(env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');

const HUNDREDTHS_OF_INCH_TO_MM = 0.254;

export class WindowsPrinterQuery {
  /**
   * @param {{
   *   execFile: typeof import('node:child_process').execFile,
   *   env?: NodeJS.ProcessEnv,
   *   timeoutMs?: number,
   *   log?: (error:unknown) => void,
   * }} deps
   */
  constructor({ execFile, env = process.env, timeoutMs = 20_000, log = console.error }) {
    this.execFile = execFile;
    this.env = env;
    this.timeoutMs = timeoutMs;
    this.log = log;
  }

  /** @returns {Promise<string|null>} nome da impressora padrão do sistema */
  async defaultPrinter() {
    const result = await this.#query('');
    return result?.defaultPrinter || null;
  }

  /** @returns {Promise<{name:string, widthMm:number, heightMm:number}[]|null>} null se não foi possível consultar */
  async papers(printerName) {
    const result = await this.#query(printerName);
    if (!result || !Array.isArray(result.papers)) return null;
    return result.papers
      .map((p) => ({
        name: String(p.name ?? ''),
        widthMm: Number(p.width) * HUNDREDTHS_OF_INCH_TO_MM,
        heightMm: Number(p.height) * HUNDREDTHS_OF_INCH_TO_MM,
      }))
      .filter((p) => p.widthMm > 0 && p.heightMm > 0);
  }

  #query(printerName) {
    return new Promise((resolve) => {
      this.execFile(powershellPath(this.env),
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', ENCODED_SCRIPT],
        {
          env: { ...this.env, IMPRIME_FACIL_PRINTER: printerName },
          encoding: 'utf8',
          windowsHide: true,
          timeout: this.timeoutMs,
        },
        (error, stdout) => {
          if (error) {
            this.log(error);
            resolve(null);
            return;
          }
          try {
            resolve(JSON.parse(String(stdout).trim()));
          } catch (parseError) {
            this.log(parseError);
            resolve(null);
          }
        });
    });
  }
}
