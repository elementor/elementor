import Container from '@elementor/ui/Container';
import PropTypes from 'prop-types';

export const AgentReadyPageContainer = ( { children } ) => (
	<Container disableGutters maxWidth="lg" sx={ { width: '100%', minWidth: 0 } }>
		{ children }
	</Container>
);

AgentReadyPageContainer.propTypes = {
	children: PropTypes.node.isRequired,
};
