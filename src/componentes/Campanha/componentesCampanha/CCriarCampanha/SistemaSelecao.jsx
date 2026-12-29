
function SistemaSelecao(props) {
    return (
        <div className='container'>
            <div className='card'>
                <p className='info-p'>Utilize o sistema base do proprio site desenvolvido pela sub-criadora e Web Designer, nele contém nomes e mecânicas originais para um RPG de fantasia com niveis de poderes menos aflorados.</p>
                <button onClick={()=> props.setBaseOuPers("SistemaBase")} >Sistema Base</button>
            </div>
            <div className='card'>
                <p className='info-p'>Selecione um sistema de RPG a sua escolha. O tipo de ficha a seguir também levará em conta essa escolha, porém você poderá modifica-la para de adequar melhor a sua campanha.  </p>
                <button onClick={()=> props.setBaseOuPers("SistemaPersonalizado")} >Sistema Personalizado</button>
            </div>
        </div>
    )
}

export default SistemaSelecao