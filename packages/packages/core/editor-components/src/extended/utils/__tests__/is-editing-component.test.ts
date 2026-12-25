import { componentsSelectors } from '../../../store/selectors';
import { isEditingComponent } from '../is-editing-component';

jest.mock( '../../../store/selectors', () => ( {
	componentsSelectors: {
		getCurrentComponentId: jest.fn(),
	},
} ) );

const mockGetCurrentComponentId = jest.mocked( componentsSelectors.getCurrentComponentId );

describe( 'isEditingComponent', () => {
	const MOCK_COMPONENT_ID = 123;

	it( 'should return true when currentComponentId is set', () => {
		// Arrange
		mockGetCurrentComponentId.mockReturnValue( MOCK_COMPONENT_ID );

		// Act
		const result = isEditingComponent();

		// Assert
		expect( result ).toBe( true );
	} );

	it( 'should return false when currentComponentId is null', () => {
		// Arrange
		mockGetCurrentComponentId.mockReturnValue( null );

		// Act
		const result = isEditingComponent();

		// Assert
		expect( result ).toBe( false );
	} );
} );
