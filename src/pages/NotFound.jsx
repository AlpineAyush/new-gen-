import { Btn } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <section className="section">
      <div className="wrap">
        <span className="label">404</span>
        <h1 className="display d-xxl" style={{ margin: '24px 0 40px' }}>Lost <em>trail.</em></h1>
        <div className="row"><Btn to="/">Back to home</Btn><Btn to="/emergency" variant="ghost">Emergency numbers</Btn></div>
      </div>
    </section>
  );
}
