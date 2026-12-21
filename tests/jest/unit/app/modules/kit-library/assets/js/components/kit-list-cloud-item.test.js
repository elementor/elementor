/* eslint-disable react/prop-types */
import { render, screen, fireEvent } from '@testing-library/react';
import Kit from 'elementor/app/modules/kit-library/assets/js/models/kit';
import KitListCloudItem from 'elementor/app/modules/kit-library/assets/js/components/kit-list-cloud-item';

jest.mock( 'elementor/app/modules/kit-library/assets/js/components/kit-list-item.scss', () => ( {} ) );

const mockNavigate = jest.fn();
jest.mock( '@reach/router', () => ( {
	useNavigate: () => mockNavigate,
} ) );

jest.mock( 'elementor/app/modules/kit-library/assets/js/context/settings-context', () => ( {
	useSettingsContext: () => ( { settings: { kit_import_nonce: 'kit-import-nonce' } } ),
} ) );

jest.mock( 'elementor-app/event-track/apps-event-tracking', () => ( {
	AppsEventTracking: {
		sendKitCloudLibraryApply: jest.fn(),
		sendKitCloudLibraryDelete: jest.fn(),
	},
} ) );

jest.mock( 'elementor-app/molecules/tooltip', () => ( { children } ) => <span>{ children }</span> );

jest.mock( '@elementor/app-ui', () => {
	const Wrapper = ( { children } ) => <div>{ children }</div>;

	return {
		Card: Wrapper,
		CardHeader: Wrapper,
		CardBody: Wrapper,
		CardImage: Wrapper,
		CardOverlay: Wrapper,
		Grid: Wrapper,
		Popover: Wrapper,
		Heading: ( { title } ) => <h3>{ title }</h3>,
		Button: ( { text, onClick } ) => <button onClick={ onClick }>{ text }</button>,
	};
} );

describe( 'KitListCloudItem', () => {
	const model = new Kit().init( {
		id: 'cloud-kit-id',
		title: 'Cloud Kit',
		thumbnailUrl: '',
	} );

	function renderAndApply( isCustomizationEnabled ) {
		global.elementorCommon = {
			config: {
				experimentalFeatures: { 'import-export-customization': isCustomizationEnabled },
			},
		};

		render( <KitListCloudItem model={ model } onDelete={ jest.fn() } /> );

		fireEvent.click( screen.getByText( 'Apply' ) );
	}

	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should include the kit import nonce in the import URL', () => {
		// Arrange & Act
		renderAndApply( true );

		// Assert
		expect( mockNavigate ).toHaveBeenCalledWith(
			'import-customization?referrer=cloud&id=cloud-kit-id&nonce=kit-import-nonce',
			{ replace: true },
		);
	} );

	it( 'should include the kit import nonce in the legacy import URL', () => {
		// Arrange & Act
		renderAndApply( false );

		// Assert
		expect( mockNavigate ).toHaveBeenCalledWith(
			'import?referrer=kit-library&source=cloud&kit_id=cloud-kit-id&nonce=kit-import-nonce',
			{ replace: true },
		);
	} );
} );
