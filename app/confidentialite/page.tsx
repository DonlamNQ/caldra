export default function Confidentialite() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        body{background:#08080d;color:#e2e8f0;font-family:'DM Sans',sans-serif}
        a{color:rgba(124,58,237,.8);text-decoration:none}
        a:hover{text-decoration:underline}
        h1{font-size:clamp(1.6rem,3vw,2.2rem);font-weight:200;letter-spacing:-1px;color:#fff;margin-bottom:2rem;line-height:1.1}
        h2{font-size:1rem;font-weight:500;color:rgba(226,232,240,.75);margin:2rem 0 .75rem;letter-spacing:.5px}
        p,li{font-size:14px;color:rgba(226,232,240,.5);line-height:1.8;font-weight:300}
        li{margin-left:1.25rem;margin-bottom:.35rem}
        .tag{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:rgba(124,58,237,.55);margin-bottom:1rem}
      ` }} />
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 3rem', borderBottom: '.5px solid rgba(255,255,255,.07)', backdropFilter: 'blur(16px)', background: 'rgba(8,8,13,.9)', fontFamily: "'DM Sans',sans-serif" }}>
        <a href="/" style={{ fontWeight: 300, fontSize: 14, letterSpacing: 5, textTransform: 'uppercase', color: '#fff', textDecoration: 'none' }}>
          Cald<span style={{ color: '#7c3aed' }}>ra</span>
        </a>
        <a href="/" style={{ fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(226,232,240,.4)', padding: '7px 16px', border: '.5px solid rgba(255,255,255,.12)', borderRadius: 4 }}>← Retour</a>
      </nav>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '9rem 2rem 5rem' }}>
        <div className="tag">RGPD</div>
        <h1>Politique de<br />confidentialité</h1>

        <p>Le responsable du traitement des données est Alhamdou KONE, entrepreneur individuel (micro-entreprise), SIREN 107 165 649, domicilié 47 rue Vivienne, 75002 Paris. Pour toute question relative à vos données : <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a>.</p>

        <h2>1. Données collectées</h2>
        <p>Caldra collecte uniquement les données nécessaires au fonctionnement du service :</p>
        <ul style={{ marginTop: '.75rem' }}>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Email</strong> — pour l'authentification et les notifications</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Coordonnées</strong> — nom, adresse, ville, pays, téléphone (inscription et facturation)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Données de trading</strong> — symbole, direction, taille, prix, PnL, horodatage (envoyées via l'API)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Règles de session</strong> — drawdown max, horaires, seuils de risque configurés par l'utilisateur</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Identifiants de connexion broker</strong> — token en lecture seule (IBKR, cTrader) ou identifiants MetaTrader 5 (mot de passe investisseur). Toujours chiffrés (AES-256-GCM), jamais en clair, révocables à tout moment. Pour Tradovate, aucun identifiant n'est demandé : autorisation OAuth donnée sur la page NinjaTrader (jetons chiffrés, section 10) ou extension Chrome (section 9)</li>
        </ul>

        <h2>2. Finalités du traitement</h2>
        <p>Les données sont utilisées exclusivement pour :</p>
        <ul style={{ marginTop: '.75rem' }}>
          <li>Analyser le comportement de trading en temps réel</li>
          <li>Générer des alertes comportementales personnalisées</li>
          <li>Calculer le score de session</li>
          <li>Produire des analytics de performance</li>
        </ul>

        <h2>3. Base légale</h2>
        <p>Le traitement est fondé sur l'exécution du contrat d'abonnement (Art. 6.1.b RGPD).</p>

        <h2>4. Durée de conservation</h2>
        <p>Les données de trading sont conservées 12 mois. Les données de compte sont supprimées dans les 30 jours suivant la résiliation, sur demande.</p>

        <h2>5. Sous-traitants</h2>
        <ul style={{ marginTop: '.75rem' }}>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Supabase</strong> — base de données (hébergement Union européenne)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Vercel</strong> — hébergement de l'application</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Railway</strong> — exécution des connecteurs broker (cTrader, Interactive Brokers)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Serveur dédié (VPS)</strong> — connecteur MetaTrader 5 (traite le mot de passe investisseur chiffré)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Stripe</strong> — paiements (données de carte jamais stockées par Caldra)</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Amazon SES</strong> — emails d'authentification</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Brevo</strong> — emails produit et liste d'attente</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Anthropic</strong> — analyse IA (plan Max uniquement, données minimisées)</li>
        </ul>
        <p style={{ marginTop: '.75rem' }}>L'hébergement des données est situé dans l'Union européenne. Certains sous-traitants (Stripe, Anthropic) sont établis hors UE ; ces transferts sont encadrés par les clauses contractuelles types de la Commission européenne.</p>

        <h2>6. Vos droits</h2>
        <p>Conformément au RGPD, vous disposez des droits d'accès, de rectification, d'effacement, de portabilité et d'opposition. La suppression de votre compte et de l'ensemble de vos données est possible directement depuis l'application (Réglages → Supprimer le compte). Pour exercer ces droits : <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a>. Vous pouvez également introduire une réclamation auprès de la CNIL (<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">cnil.fr</a>).</p>

        <h2>7. Cookies</h2>
        <p>Caldra utilise uniquement des cookies de session strictement nécessaires à l'authentification (Supabase Auth). Aucun cookie publicitaire ni de tracking tiers n'est utilisé : aucun bandeau de consentement n'est donc requis.</p>

        <h2>8. Sécurité</h2>
        <p>Les données sensibles (mots de passe broker, tokens de connexion) sont chiffrées au repos en AES-256-GCM ; elles ne sont jamais stockées en clair. L'accès aux données est cloisonné par utilisateur (Row Level Security) et toutes les communications sont chiffrées en transit (HTTPS).</p>

        <h2>9. Extension Chrome « Caldra pour Tradovate »</h2>
        <p>Cette extension facultative relie un compte Tradovate à Caldra. Elle ne s'exécute que sur la plateforme de trading Tradovate (trader.tradovate.com, web.ninjatrader.com) et sur getcaldra.com, pour la liaison au compte.</p>
        <ul style={{ marginTop: '.75rem' }}>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Données lues</strong> : les exécutions et positions que la plateforme affiche déjà (contrat, sens, quantité, prix, horaires) et le nom des comptes de trading.</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Données envoyées à Caldra</strong> : pour chaque trade, le symbole, le sens, la taille, les prix d'entrée et de sortie, les horaires et le P&amp;L ; le nom des comptes suivis et la version de l'extension (signal de présence, une fois par minute au plus).</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Jamais collectées</strong> : identifiants et mot de passe Tradovate, jeton de session (il reste dans la page et sert seulement à lire la fiche d'un contrat auprès de Tradovate), soldes, historique de navigation, contenu des autres sites.</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Stockage local</strong> : la clé de liaison Caldra et la liste des trades déjà envoyés (10 jours), dans le stockage de l'extension sur votre ordinateur.</li>
        </ul>
        <p style={{ marginTop: '.75rem' }}>Ces données servent uniquement aux finalités de la section 2 ; elles ne sont ni vendues, ni transmises à des tiers, ni utilisées à des fins publicitaires ou d'évaluation de solvabilité, conformément aux règles « Limited Use » du Chrome Web Store. L'extension ne passe aucun ordre. La déconnexion depuis Caldra ou la désinstallation de l'extension arrête immédiatement toute collecte.</p>

        <h2>10. Connexion directe Tradovate (NinjaTrader)</h2>
        <p>La connexion directe passe par le service officiel de NinjaTrader (protocole OAuth 2.1). Vous vous connectez sur la page NinjaTrader et choisissez les accès accordés ; Caldra ne voit jamais votre mot de passe.</p>
        <ul style={{ marginTop: '.75rem' }}>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Conservé par Caldra</strong> : les jetons d'accès délivrés par NinjaTrader, chiffrés en AES-256-GCM, le nom des comptes de trading et la liste des trades déjà importés (10 jours).</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Données lues</strong> : la liste des comptes et l'historique des exécutions (contrat, sens, quantité, prix, horaires), depuis les serveurs de NinjaTrader, toutes les 15 secondes. Seuls les trades postérieurs à la connexion sont importés.</li>
          <li><strong style={{ color: 'rgba(226,232,240,.65)' }}>Jamais utilisé</strong> : passage, modification ou annulation d'ordres, réglages de risque, alertes. Caldra n'appelle que des fonctions de lecture, et vous pouvez refuser l'écriture sur la page NinjaTrader.</li>
        </ul>
        <p style={{ marginTop: '.75rem' }}>La déconnexion depuis Caldra efface les jetons. Vous pouvez aussi retirer l'accès à tout moment depuis Tradovate (Application Settings, App Permissions).</p>

        <div style={{ marginTop: '3rem', paddingTop: '2rem', borderTop: '.5px solid rgba(255,255,255,.07)', fontSize: 13, color: 'rgba(226,232,240,.25)' }}>
          Dernière mise à jour : décembre 2026
        </div>
      </main>

      <footer style={{ borderTop: '.5px solid rgba(255,255,255,.07)', padding: '1.5rem 3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'rgba(226,232,240,.2)', fontSize: 12, fontFamily: "'DM Sans',sans-serif" }}>
        <span>© 2026 Caldra</span>
        <div style={{ display: 'flex', gap: '2rem' }}>
          <a href="/mentions-legales" style={{ color: 'rgba(226,232,240,.35)' }}>CGU</a>
          <a href="/confidentialite" style={{ color: 'rgba(226,232,240,.35)' }}>Confidentialité</a>
          <a href="/support" style={{ color: 'rgba(226,232,240,.35)' }}>Support</a>
        </div>
      </footer>
    </>
  )
}
