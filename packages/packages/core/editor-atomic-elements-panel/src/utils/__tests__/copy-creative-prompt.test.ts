import { copyCreativePrompt } from '../copy-creative-prompt';

describe( 'copyCreativePrompt', () => {
	it( 'should copy text using execCommand', () => {
		const execCommand = jest.spyOn( document, 'execCommand' ).mockReturnValue( true );

		expect( copyCreativePrompt( 'Hello Angie' ) ).toBe( true );
		expect( execCommand ).toHaveBeenCalledWith( 'copy' );

		execCommand.mockRestore();
	} );
} );