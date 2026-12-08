import { classifyCheckFix } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-check-fixes';
import {
	FIX_WITH_ANGIE,
	FIX_WITH_MANUAL,
	FIX_WITH_TOGGLE,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';

describe( 'classifyCheckFix', () => {
	it( 'keeps Ally internal notes out of Angie when there is no prompt marker', () => {
		// Arrange
		const notes = 'Ally flags 3 images without alt text. Internal: run the Ally scan first.';
		const check = { id: 'image-alt-text', fixBy: 'Ally', fixDetails: notes };

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result ).toMatchObject( { fixWith: FIX_WITH_MANUAL, fixPrompt: '', howToFix: notes } );
	} );

	it( 'sends an Ally check to Angie when it carries an explicit prompt', () => {
		// Arrange
		const check = { id: 'image-alt-text', fixBy: 'Ally', fixDetails: 'PROMPT: "Add alt text to every image."' };

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result ).toMatchObject( { fixWith: FIX_WITH_ANGIE, fixPrompt: 'Add alt text to every image.' } );
	} );

	it( 'ignores quoted UI labels that appear before the prompt marker', () => {
		// Arrange
		const check = {
			id: 'paginated-content',
			fixBy: 'Angie',
			fixDetails: 'Replace the "Load more" button with links. PROMPT: "Add crawlable pagination links to the blog archive."',
		};

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result.fixPrompt ).toBe( 'Add crawlable pagination links to the blog archive.' );
	} );

	it( 'sends the full instruction when it only quotes a UI label and has no prompt marker', () => {
		// Arrange
		const instruction = 'Replace the "Load more" button with crawlable pagination links.';
		const check = { id: 'paginated-content', fixBy: 'Angie', fixDetails: instruction };

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result.fixPrompt ).toBe( instruction );
	} );

	it( 'reads an unquoted prompt after the marker', () => {
		// Arrange
		const check = { id: 'faq-schema', fixBy: 'Manual', fixDetails: 'See docs. Prompt: Add FAQ schema to the FAQ page.' };

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result ).toMatchObject( { fixWith: FIX_WITH_ANGIE, fixPrompt: 'Add FAQ schema to the FAQ page.' } );
	} );

	it( 'maps code-fence-validity to the Markdown Content toggle', () => {
		// Arrange
		const check = { id: 'code-fence-validity', fixBy: 'Angie', fixDetails: 'PROMPT: "Fix the code fences."' };

		// Act
		const result = classifyCheckFix( check );

		// Assert
		expect( result ).toMatchObject( { fixWith: FIX_WITH_TOGGLE, fixPrompt: '' } );
	} );
} );
