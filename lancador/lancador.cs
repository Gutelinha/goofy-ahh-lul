// O programa que a pessoa abre: liga o servidor sem janela preta e deixa um icone perto do relogio para abrir a tela ou encerrar.
// So inicia o node.exe da propria pasta; nao fala com o LoL nem com o jogo.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Windows.Forms;

static class Lancador {
  const string Nome = "goofy ahh lul";
  static readonly string Pasta = AppDomain.CurrentDomain.BaseDirectory;
  static volatile string erro = "";
  static bool saindo;

  static Process Ligar(string opcao) {
    string node = Path.Combine(Pasta, "node", "node.exe");
    var p = new Process { EnableRaisingEvents = true, StartInfo = new ProcessStartInfo(File.Exists(node) ? node : "node", "server.mjs " + opcao) {
      WorkingDirectory = Pasta, UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true, RedirectStandardOutput = true, StandardErrorEncoding = System.Text.Encoding.UTF8 } };
    p.ErrorDataReceived += (s, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) { string t = erro + e.Data + "\n"; erro = t.Length > 900 ? t.Substring(t.Length - 900) : t; } };
    p.OutputDataReceived += (s, e) => { };
    p.Start(); p.BeginErrorReadLine(); p.BeginOutputReadLine();
    return p;
  }

  static void Avisar(string texto) { MessageBox.Show(texto, Nome, MessageBoxButtons.OK, MessageBoxIcon.Warning); }

  // Pede para o servidor sair; se ele nao responder, fecha so o processo que este programa abriu.
  static void Encerrar(Process servidor) {
    saindo = true;
    try {
      using (var w = new WebClient { Proxy = null }) {
        w.Headers[HttpRequestHeader.ContentType] = "application/json";
        w.UploadStringAsync(new Uri("http://127.0.0.1:" + (Environment.GetEnvironmentVariable("PORTA") ?? "4747") + "/api/encerrar"), "{}");
        if (servidor.WaitForExit(3000)) return;
      }
    } catch (Exception) { }
    try { if (!servidor.HasExited) servidor.Kill(); } catch (Exception) { }
  }

  [STAThread]
  static int Main(string[] args) {
    Application.EnableVisualStyles();
    if (!File.Exists(Path.Combine(Pasta, "server.mjs"))) { Avisar("Faltam arquivos do programa.\n\nClique com o botão direito no .zip, escolha \"Extrair tudo\" e abra de dentro da pasta extraída."); return 1; }
    Process servidor;
    try { servidor = Ligar(Array.IndexOf(args, "--segundo-plano") >= 0 ? "--segundo-plano" : "--abrir"); }
    catch (Exception e) { Avisar("Não consegui iniciar o Node.\n\n" + e.Message); return 1; }

    using (var fluxo = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.ico"))
    using (var icone = new NotifyIcon { Icon = new Icon(fluxo, SystemInformation.SmallIconSize), Text = Nome, ContextMenuStrip = new ContextMenuStrip() })
    using (var vigia = new Timer { Interval = 300 }) {
      EventHandler abrir = (s, e) => { try { Ligar("--abrir"); } catch (Exception x) { Avisar(x.Message); } }; // com o servidor no ar, isto so abre a tela
      icone.ContextMenuStrip.Items.Add("Abrir a tela", null, abrir);
      icone.ContextMenuStrip.Items.Add("Encerrar", null, (s, e) => { icone.Visible = false; Encerrar(servidor); Application.Exit(); });
      icone.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) abrir(s, e); };
      int passos = 0;
      vigia.Tick += (s, e) => {
        if (saindo) return;
        // Sai junto quando a pessoa encerra pela tela, ou quando o programa ja estava aberto.
        if (servidor.HasExited) { vigia.Stop(); icone.Visible = false; if (servidor.ExitCode != 0) { servidor.WaitForExit(); Avisar("O programa fechou com um erro.\n\n" + erro); } Application.Exit(); }
        else if (++passos == 4) icone.Visible = true;
      };
      vigia.Start();
      Application.Run();
    }
    return 0;
  }
}
