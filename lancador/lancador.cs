// O programa que a pessoa abre: liga o servidor sem janela preta e deixa um ícone perto do relógio para abrir a tela ou encerrar.
// Só inicia o node.exe da própria pasta; não fala com o LoL nem com o jogo.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

static class Lancador
{
    const string Nome = "goofy ahh lul";
    const string SegundoPlano = "--segundo-plano";
    const string AbrirTela = "--abrir";
    const int TamanhoMaximoDoErro = 900;
    const int EsperaParaEncerrarMs = 3000;
    const int IntervaloDaVigiaMs = 300;
    const int PassosAteMostrarIcone = 4;

    static readonly string Pasta = AppDomain.CurrentDomain.BaseDirectory;
    static volatile string ultimosErros = "";
    static bool saindo;

    static Process LigarServidor(string opcao)
    {
        string nodeDaPasta = Path.Combine(Pasta, "node", "node.exe");
        var inicio = new ProcessStartInfo(File.Exists(nodeDaPasta) ? nodeDaPasta : "node", "server.mjs " + opcao)
        {
            WorkingDirectory = Pasta,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true,
            RedirectStandardOutput = true,
            StandardErrorEncoding = Encoding.UTF8
        };
        var processo = new Process { EnableRaisingEvents = true, StartInfo = inicio };
        processo.ErrorDataReceived += (origem, evento) => GuardarErro(evento.Data);
        processo.OutputDataReceived += (origem, evento) => { };
        processo.Start();
        processo.BeginErrorReadLine();
        processo.BeginOutputReadLine();
        return processo;
    }

    static void GuardarErro(string linha)
    {
        if (string.IsNullOrWhiteSpace(linha)) return;
        string texto = ultimosErros + linha + "\n";
        ultimosErros = texto.Length > TamanhoMaximoDoErro ? texto.Substring(texto.Length - TamanhoMaximoDoErro) : texto;
    }

    static void Avisar(string texto)
    {
        MessageBox.Show(texto, Nome, MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    // Pede para o servidor sair; se ele não responder, fecha só o processo que este programa abriu.
    static void Encerrar(Process servidor)
    {
        saindo = true;
        string porta = Environment.GetEnvironmentVariable("PORTA") ?? "4747";
        try
        {
            using (var cliente = new WebClient { Proxy = null })
            {
                cliente.Headers[HttpRequestHeader.ContentType] = "application/json";
                cliente.UploadStringAsync(new Uri("http://127.0.0.1:" + porta + "/api/encerrar"), "{}");
                if (servidor.WaitForExit(EsperaParaEncerrarMs)) return;
            }
        }
        catch (Exception) { }
        try
        {
            if (!servidor.HasExited) servidor.Kill();
        }
        catch (Exception) { }
    }

    // Com o servidor no ar, isto só abre a tela.
    static void AbrirATela()
    {
        try
        {
            LigarServidor(AbrirTela);
        }
        catch (Exception erro)
        {
            Avisar(erro.Message);
        }
    }

    static NotifyIcon CriarIcone(Process servidor)
    {
        using (Stream logo = Assembly.GetExecutingAssembly().GetManifestResourceStream("logo.ico"))
        {
            var icone = new NotifyIcon
            {
                Icon = new Icon(logo, SystemInformation.SmallIconSize),
                Text = Nome,
                ContextMenuStrip = new ContextMenuStrip()
            };
            icone.ContextMenuStrip.Items.Add("Abrir a tela", null, (origem, evento) => AbrirATela());
            icone.ContextMenuStrip.Items.Add("Encerrar", null, (origem, evento) =>
            {
                icone.Visible = false;
                Encerrar(servidor);
                Application.Exit();
            });
            icone.MouseClick += (origem, evento) =>
            {
                if (evento.Button == MouseButtons.Left) AbrirATela();
            };
            return icone;
        }
    }

    // Sai junto quando a pessoa encerra pela tela, ou quando o programa já estava aberto.
    static void SairComOServidor(Process servidor, NotifyIcon icone)
    {
        icone.Visible = false;
        if (servidor.ExitCode != 0)
        {
            servidor.WaitForExit();
            Avisar("O programa fechou com um erro.\n\n" + ultimosErros);
        }
        Application.Exit();
    }

    static void Vigiar(Process servidor)
    {
        using (NotifyIcon icone = CriarIcone(servidor))
        using (var vigia = new Timer { Interval = IntervaloDaVigiaMs })
        {
            int passos = 0;
            vigia.Tick += (origem, evento) =>
            {
                if (saindo) return;
                if (servidor.HasExited)
                {
                    vigia.Stop();
                    SairComOServidor(servidor, icone);
                }
                else if (++passos == PassosAteMostrarIcone)
                {
                    icone.Visible = true;
                }
            };
            vigia.Start();
            Application.Run();
        }
    }

    [STAThread]
    static int Main(string[] argumentos)
    {
        Application.EnableVisualStyles();
        if (!File.Exists(Path.Combine(Pasta, "server.mjs")))
        {
            Avisar("Faltam arquivos do programa.\n\nClique com o botão direito no .zip, escolha \"Extrair tudo\" e abra de dentro da pasta extraída.");
            return 1;
        }
        Process servidor;
        try
        {
            bool semTela = Array.IndexOf(argumentos, SegundoPlano) >= 0;
            servidor = LigarServidor(semTela ? SegundoPlano : AbrirTela);
        }
        catch (Exception erro)
        {
            Avisar("Não consegui iniciar o Node.\n\n" + erro.Message);
            return 1;
        }
        Vigiar(servidor);
        return 0;
    }
}
