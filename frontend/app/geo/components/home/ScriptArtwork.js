/** A signpost lettered in three of the world's writing systems. */
import { fontStackFor } from '../../script/fonts';

const ARMS = [
  { board: 'brown', to: 'left', text: 'आज सुबह', lang: 'hi', script: 'deva' },
  { board: 'blue', to: 'right', text: 'இன்று காலை', lang: 'ta', script: 'taml' },
  { board: 'green', to: 'left', text: 'ዛሬ ጠዋት', lang: 'am', script: 'ethi' },
];

export default function ScriptArtwork({ className = '' }) {
  return (
    <div className={`pe-signpost ${className}`} aria-hidden="true">
      <i className="pe-signpost-pole" />
      {ARMS.map((arm) => (
        <span key={arm.text} className="pe-board pe-arm" data-board={arm.board} data-to={arm.to} lang={arm.lang} style={{ fontFamily: fontStackFor(arm.script) }}>
          <b>{arm.text}</b>
        </span>
      ))}
    </div>
  );
}
