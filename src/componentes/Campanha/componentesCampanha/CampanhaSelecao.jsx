

function CampanhaSelecao(props) {
    return (
        <div className='container'>
            <div className='card'>
                <p className='info-p'>Confira as campanhas em que você está participando, edite sua ficha como quiser, gerencie seu inventario, status, e realize rolagem de dados personalizados.</p>
                <button onClick={()=> props.setCsShow("Mcampanha")}>Minhas Campanhas</button>
            </div>
            <div className='card'>
                <p className='info-p'>Crie aqui sua nova campanha com sistema a sua escolha, você poderá escolher entre tipos de fichas e todos os jogadores de sua campanha serão obrigados o mesmo tipo.</p>
                <button onClick={()=> props.setCsShow("Ccampanha")}>Criar Campanha</button>
            </div>
        </div>
    )
}

export default CampanhaSelecao