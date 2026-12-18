import { type DropElementParams, type V1Element } from '@elementor/editor-elements';
import { registerDataHook } from '@elementor/editor-v1-adapters';

export type DropContainer = V1Element;

export type DropRedirectResult = {
	shouldRedirect: boolean;
	container: DropContainer;
};

export type DropRedirectConfig = {
	shouldHandle: () => boolean;
	resolveRedirect: ( container: DropContainer ) => DropRedirectResult;
};

type DropArgs = {
	container?: DropContainer;
	containers?: DropContainer[];
	model?: DropElementParams[ 'model' ];
	options?: DropElementParams[ 'options' ];
};

export function registerDropContainerRedirect( config: DropRedirectConfig ): void {
	registerDataHook( 'dependency', 'preview/drop', ( args: DropArgs ) => {
		if ( ! config.shouldHandle() ) {
			return true;
		}

		const containers = args.containers ?? ( args.container ? [ args.container ] : [] );

		for ( const container of containers ) {
			const { shouldRedirect, container: redirectedContainer } = config.resolveRedirect( container );

			if ( ! shouldRedirect ) {
				continue;
			}

			if ( args.containers ) {
				const index = args.containers.indexOf( container );
				args.containers[ index ] = redirectedContainer;
			} else {
				args.container = redirectedContainer;
			}
		}

		return true;
	} );
}
