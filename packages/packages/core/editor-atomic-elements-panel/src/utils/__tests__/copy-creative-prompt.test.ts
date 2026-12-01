import { copyCreativePrompt } from '../copy-creative-prompt';

describe( 'copyCreativePrompt', () => {
	it( 'should copy text using execCommand', () => {
		const execCommand = jest.fn().mockReturnValue( true );
		Object.defineProperty( document, 'execCommand', { value: execCommand, configurable: true } );
		jest.spyOn( HTMLTextAreaElement.prototype, 'select' ).mockImplementation( () => {} );

		expect( copyCreativePrompt( 'Hello Angie' ) ).toBe( true );
		expect( execCommand ).toHaveBeenCalledWith( 'copy' );
	} );
} );
