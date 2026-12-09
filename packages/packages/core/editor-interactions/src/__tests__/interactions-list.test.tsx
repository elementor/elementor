import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { openEventListenersDeleteDialog } from '../components/event-listeners-delete-dialog';
import { InteractionsList } from '../components/interactions-list';
import { PopupStateProvider } from '../contexts/popup-state-context';
import { type ElementInteractions } from '../types';
import { getInteractionsConfig } from '../utils/get-interactions-config';
import { findListenersOf } from '../utils/interaction-events';

jest.mock( '../utils/interaction-events', () => ( {
	...jest.requireActual( '../utils/interaction-events' ),
	findListenersOf: jest.fn( () => [] ),
} ) );

jest.mock( '../components/event-listeners-delete-dialog', () => ( {
	openEventListenersDeleteDialog: jest.fn(),
} ) );

jest.mock( '../utils/get-interactions-config', () => ( {
	getInteractionsConfig: jest.fn( () => ( {
		constants: {
			defaultDuration: 600,
			defaultDelay: 0,
			slideDistance: 100,
			scaleStart: 0,
			defaultEasing: 'easeIn',
		},
	} ) ),
} ) );

jest.mock( '../contexts/interactions-context', () => ( {
	useInteractionsContext: jest.fn( () => ( {
		elementId: 'test-element-id',
		interactions: { version: 1, items: [] },
		setInteractions: jest.fn(),
		playInteractions: jest.fn(),
	} ) ),
} ) );

const createInteraction = (
	trigger: string,
	effect: string,
	type: string,
	direction: string,
	duration: number,
	delay: number
): ElementInteractions => ( {
	version: 1,
	items: [
		{
			$$type: 'interaction-item',
			value: {
				interaction_id: { $$type: 'string', value: 'test-id' },
				trigger: { $$type: 'string', value: trigger },
				animation: {
					$$type: 'animation-preset-props',
					value: {
						effect: { $$type: 'string', value: effect },
						type: { $$type: 'string', value: type },
						direction: { $$type: 'string', value: direction },
						timing_config: {
							$$type: 'timing-config',
							value: {
								duration: {
									$$type: 'size',
									value: {
										size: duration,
										unit: 'ms',
									},
								},
								delay: {
									$$type: 'size',
									value: {
										size: delay,
										unit: 'ms',
									},
								},
							},
						},
						config: {
							$$type: 'config',
							value: {
								replay: { $$type: 'boolean', value: false },
								easing: { $$type: 'string', value: 'easeIn' },
								relativeTo: { $$type: 'string', value: 'viewport' },
								repeat: { $$type: 'string', value: '' },
								times: { $$type: 'number', value: 1 },
								start: { $$type: 'size', value: { size: 85, unit: '%' } },
								end: { $$type: 'size', value: { size: 15, unit: '%' } },
							},
						},
					},
				},
			},
		},
	],
} );

describe( 'InteractionsList', () => {
	afterEach( () => {
		jest.clearAllMocks();
	} );

	test.each( [
		[ 'load', 'fade', 'in', '', 300, 0, 'On page load: Fade In' ],
		[ 'load', 'fade', 'in', '', 500, 0, 'On page load: Fade In' ],
		[ 'scrollOut', 'fade', 'out', '', 800, 200, 'Scroll out of view: Fade Out' ],
		[ 'scrollIn', 'slide', 'in', 'top', 600, 0, 'Scroll into view: Slide In' ],
	] )(
		'displays formatted label for trigger=%s effect=%s type=%s',
		( trigger, effect, type, direction, duration, delay, expectedLabel ) => {
			// Arrange
			const onSelectInteractions = jest.fn();
			const interactions = createInteraction( trigger, effect, type, direction, duration, delay );

			// Act
			render(
				<PopupStateProvider>
					<InteractionsList
						interactions={ interactions }
						onSelectInteractions={ onSelectInteractions }
						onPlayInteraction={ jest.fn() }
					/>
				</PopupStateProvider>
			);

			// Assert
			expect( screen.getByText( expectedLabel ) ).toBeInTheDocument();
		}
	);
} );

describe( 'InteractionsList onPlayInteraction', () => {
	it( 'should call onPlayInteraction when preview button is clicked', () => {
		const mockOnPlayInteraction = jest.fn();
		const interactions = createInteraction( 'load', 'fade', 'in', '', 300, 0 );

		render(
			<PopupStateProvider>
				<InteractionsList
					interactions={ interactions }
					onSelectInteractions={ jest.fn() }
					onPlayInteraction={ mockOnPlayInteraction }
				/>
			</PopupStateProvider>
		);

		const previewButton = screen.getByLabelText( /play interaction/i );
		fireEvent.click( previewButton );

		expect( mockOnPlayInteraction ).toHaveBeenCalledWith( 'test-id' );
	} );

	it( 'should call onPlayInteraction with correct interaction ID for each item', () => {
		const mockOnPlayInteraction = jest.fn();
		const interactions = {
			version: 1,
			items: [
				{
					$$type: 'interaction-item',
					value: {
						interaction_id: { $$type: 'string', value: 'id-1' },
						trigger: { $$type: 'string', value: 'load' },
						animation: {
							$$type: 'animation-preset-props',
							value: {
								effect: { $$type: 'string', value: 'fade' },
								type: { $$type: 'string', value: 'in' },
								direction: { $$type: 'string', value: '' },
								timing_config: {
									$$type: 'timing-config',
									value: {
										duration: {
											$$type: 'size',
											value: {
												size: 300,
												unit: 'ms',
											},
										},
										delay: {
											$$type: 'size',
											value: {
												size: 0,
												unit: 'ms',
											},
										},
									},
								},
							},
						},
					},
				},
				{
					$$type: 'interaction-item',
					value: {
						interaction_id: { $$type: 'string', value: 'id-2' },
						trigger: { $$type: 'string', value: 'scrollIn' },
						animation: {
							$$type: 'animation-preset-props',
							value: {
								effect: { $$type: 'string', value: 'slide' },
								type: { $$type: 'string', value: 'in' },
								direction: { $$type: 'string', value: 'top' },
								timing_config: {
									$$type: 'timing-config',
									value: {
										duration: {
											$$type: 'number',
											value: {
												size: 500,
												unit: 'ms',
											},
										},
										delay: {
											$$type: 'number',
											value: {
												size: 0,
												unit: 'ms',
											},
										},
									},
								},
							},
						},
					},
				},
			],
		};

		render(
			<PopupStateProvider>
				<InteractionsList
					interactions={ interactions as ElementInteractions }
					onSelectInteractions={ jest.fn() }
					onPlayInteraction={ mockOnPlayInteraction }
				/>
			</PopupStateProvider>
		);

		const previewButtons = screen.getAllByLabelText( /play interaction/i );
		fireEvent.click( previewButtons[ 0 ] );
		expect( mockOnPlayInteraction ).toHaveBeenCalledWith( 'id-1' );

		fireEvent.click( previewButtons[ 1 ] );
		expect( mockOnPlayInteraction ).toHaveBeenCalledWith( 'id-2' );
	} );

	it( 'should handle interactions with breakpoints data', () => {
		const mockOnPlayInteraction = jest.fn();
		const interactions = {
			version: 1,
			items: [
				{
					$$type: 'interaction-item',
					value: {
						interaction_id: { $$type: 'string', value: 'id-with-breakpoints' },
						trigger: { $$type: 'string', value: 'load' },
						animation: {
							$$type: 'animation-preset-props',
							value: {
								effect: { $$type: 'string', value: 'fade' },
								type: { $$type: 'string', value: 'in' },
								direction: { $$type: 'string', value: '' },
								timing_config: {
									$$type: 'timing-config',
									value: {
										duration: {
											$$type: 'size',
											value: {
												size: 300,
												unit: 'ms',
											},
										},
										delay: {
											$$type: 'size',
											value: {
												size: 0,
												unit: 'ms',
											},
										},
									},
								},
							},
						},
						breakpoints: {
							$$type: 'interaction-breakpoints',
							value: {
								excluded: {
									$$type: 'excluded-breakpoints',
									value: [
										{ $$type: 'string', value: 'desktop' },
										{ $$type: 'string', value: 'tablet' },
									],
								},
							},
						},
					},
				},
			],
		};

		render(
			<PopupStateProvider>
				<InteractionsList
					interactions={ interactions as ElementInteractions }
					onSelectInteractions={ jest.fn() }
					onPlayInteraction={ mockOnPlayInteraction }
				/>
			</PopupStateProvider>
		);

		expect( screen.getByText( 'On page load: Fade In' ) ).toBeInTheDocument();
	} );

	describe( 'removing an interaction that fires an event', () => {
		const renderAndRemoveEmitter = ( onSelectInteractions: jest.Mock ) => {
			const interactions = createInteraction( 'load', 'code', 'in', '', 300, 0 );
			interactions.items[ 0 ].value.animation.value.fires_event = {
				$$type: 'string',
				value: 'ready',
			};

			render(
				<PopupStateProvider>
					<InteractionsList
						interactions={ interactions }
						onSelectInteractions={ onSelectInteractions }
						onPlayInteraction={ jest.fn() }
					/>
				</PopupStateProvider>
			);

			fireEvent.click( screen.getByLabelText( 'Remove' ) );

			return onSelectInteractions;
		};

		beforeEach( () => {
			jest.mocked( openEventListenersDeleteDialog ).mockClear();
			jest.mocked( getInteractionsConfig ).mockReturnValue( {
				...jest.mocked( getInteractionsConfig )(),
				codeInteractionsEnabled: true,
			} );
		} );

		it( 'asks for confirmation before removing when other interactions listen to the event', () => {
			// Arrange
			jest.mocked( findListenersOf ).mockReturnValue( [ 'ready' ] );

			// Act
			const onSelectInteractions = jest.fn();
			renderAndRemoveEmitter( onSelectInteractions );

			// Assert
			expect( findListenersOf ).toHaveBeenCalledWith(
				[ 'ready' ],
				[ 'test-element-id' ],
				[ expect.objectContaining( { items: [] } ) ]
			);
			expect( openEventListenersDeleteDialog ).toHaveBeenCalledWith( [ 'ready' ], expect.any( Function ) );
			expect( onSelectInteractions ).not.toHaveBeenCalled();
		} );

		it( 'removes the interaction once the dialog is confirmed', () => {
			// Arrange
			jest.mocked( findListenersOf ).mockReturnValue( [ 'ready' ] );
			const onSelectInteractions = jest.fn();
			renderAndRemoveEmitter( onSelectInteractions );

			// Act
			jest.mocked( openEventListenersDeleteDialog ).mock.calls[ 0 ][ 1 ]();

			// Assert
			expect( onSelectInteractions ).toHaveBeenCalledWith( expect.objectContaining( { items: [] } ) );
		} );

		it( 'removes immediately without a dialog when nothing listens to the event', () => {
			// Arrange
			jest.mocked( findListenersOf ).mockReturnValue( [] );

			// Act
			const onSelectInteractions = jest.fn();
			renderAndRemoveEmitter( onSelectInteractions );

			// Assert
			expect( openEventListenersDeleteDialog ).not.toHaveBeenCalled();
			expect( onSelectInteractions ).toHaveBeenCalledWith( expect.objectContaining( { items: [] } ) );
		} );
	} );
} );
