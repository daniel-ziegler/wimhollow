// A test page that couldn't get the lab shows the prototype's own version (server/lab.ts). That looks as if feedback had never arrived, so it says so, and a click tries again.
const why = document.querySelector<HTMLMetaElement>('meta[name=no-lab]')?.content;
if (why !== undefined) {
  const says = document.createElement('button');
  says.type = 'button'; says.title = `The lab said: ${why}`;
  says.textContent = 'The lab didn’t answer, so this is the older, normal version. Click to try again.';
  Object.assign(says.style, { position: 'fixed', zIndex: '99', left: '50%', bottom: '1rem', translate: '-50% 0', maxWidth: 'calc(100vw - 2rem)', padding: '.6rem 1.1rem', border: '3px solid #1d1830', borderRadius: '1rem', background: '#f5a093', color: '#1d1830', font: '800 1rem/1.25 Nunito, system-ui, sans-serif', cursor: 'pointer' });
  says.addEventListener('click', () => location.reload());
  document.body.append(says);
}
