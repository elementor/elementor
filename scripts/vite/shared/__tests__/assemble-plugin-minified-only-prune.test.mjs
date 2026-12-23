import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
	MINIFIED_ONLY_PRUNE_PATTERNS,
	matchesOrderedPatterns,
} from '../../assemble-plugin.mjs';

describe( 'matchesOrderedPatterns (MINIFIED_ONLY_PRUNE_PATTERNS)', () => {
	const shouldPrune = ( path ) =>
		matchesOrderedPatterns( path, MINIFIED_ONLY_PRUNE_PATTERNS );

	it( 'prunes unminified Core JS under assets/js', () => {
		assert.equal( shouldPrune( 'assets/js/frontend.js' ), true );
		assert.equal( shouldPrune( 'assets/js/packages/editor/editor.js' ), true );
	} );

	it( 'does not prune minified Core JS or companion assets/js files', () => {
		assert.equal( shouldPrune( 'assets/js/frontend.min.js' ), false );
		assert.equal( shouldPrune( 'assets/js/packages/editor/editor.min.js' ), false );
		assert.equal( shouldPrune( 'assets/js/packages/editor/editor.strings.js' ), false );
		assert.equal( shouldPrune( 'assets/js/packages/editor/editor.asset.php' ), false );
	} );

	it( 'does not prune CSS or lib JavaScript', () => {
		assert.equal( shouldPrune( 'assets/css/frontend.css' ), false );
		assert.equal( shouldPrune( 'assets/lib/tipsy/tipsy.js' ), false );
	} );
} );
