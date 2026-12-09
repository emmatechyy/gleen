import Link from "next/link";
import Logo from "./Logo";

export default function HomePage() {
  return (
    <>
      <header className="top">
        <div className="wrap top-row">
          <Link className="wordmark" href="/" aria-label="Gleen, home"><Logo /></Link>
        </div>
      </header>
      <main className="wrap home">
        <section className="home-hero">
          <h1>A receipt for a regular crypto buy.</h1>
          <p>See what it would have given you in naira, and around the world.</p>
          <div className="actions">
            <Link className="enter" href="/receipt">Enter</Link>
            <Link className="quiet" href="/resources">Resources</Link>
          </div>
        </section>

        <section className="how-home" aria-labelledby="how-h">
          <h2 id="how-h">How it works</h2>
          <ol>
            <li>
              <span className="n">1</span>
              <div>
                <h3>Pick a coin</h3>
                <p>The receipt starts in Nigerian naira. You can switch currency later.</p>
              </div>
            </li>
            <li>
              <span className="n">2</span>
              <div>
                <h3>Set the buy</h3>
                <p>Enter an amount and how often you would buy, such as once a month on payday.</p>
              </div>
            </li>
            <li>
              <span className="n">3</span>
              <div>
                <h3>Read the receipt</h3>
                <p>See what you put in, what you would hold, and how the same buy did in other currencies, compared with naira.</p>
              </div>
            </li>
          </ol>
        </section>
      </main>
      <footer className="wrap colophon">
        <p>Gleen is not financial advice. Past prices do not predict future prices.</p>
        <p>Built by Sniper for the CoinMarketCap API Hackathon, Round 2.</p>
      </footer>
    </>
  );
}
