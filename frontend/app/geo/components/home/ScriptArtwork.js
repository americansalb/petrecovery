/** A signpost. Script's arms are lettered in real writing systems. */
import { fontStackFor } from '../../script/fonts';

const ARMS = {
  script: [
    { board: 'brown', to: 'left', text: 'आज सुबह', lang: 'hi', script: 'deva' },
    { board: 'blue', to: 'right', text: 'இன்று காலை', lang: 'ta', script: 'taml' },
    { board: 'green', to: 'left', text: 'ዛሬ ጠዋት', lang: 'am', script: 'ethi' },
  ],
  street: [
    { board: 'green', to: 'right', text: '? km' },
    { board: 'blue', to: 'left', text: 'Here?' },
    { board: 'brown', to: 'right', text: 'Or here?' },
  ],
};

export default function ScriptArtwork({ game = 'script', className = '' }) {
  return (
    <div className={`pe-signpost ${className}`} aria-hidden="true">
      <i className="pe-signpost-pole" />
      {ARMS[game].map((arm) => (
        <span
          key={arm.text}
          className="pe-arm"
          data-board={arm.board}
          data-to={arm.to}
          lang={arm.lang}
          style={arm.script ? { fontFamily: fontStackFor(arm.script) } : undefined}
        >
          <b>{arm.text}</b>
        </span>
      ))}
    </div>
  );
}
