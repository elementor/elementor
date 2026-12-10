import { injectIntoTop } from '@elementor/editor';

import { register } from '../init';

jest.mock( '@elementor/editor', () => ( {
	injectIntoTop: jest.fn(),
} ) );

describe( 'register', () => {
	it( 'injects each notice under its own id so several notices can coexist', () => {
		// Arrange.
		const FirstNotice = () => null;
		const SecondNotice = () => null;

		// Act.
		register( FirstNotice );
		register( SecondNotice, 'second-notice' );

		// Assert.
		expect( jest.mocked( injectIntoTop ).mock.calls.map( ( [ { id } ] ) => id ) ).toEqual( [
			'editor-elements-panel-notice',
			'second-notice',
		] );
	} );
} );
