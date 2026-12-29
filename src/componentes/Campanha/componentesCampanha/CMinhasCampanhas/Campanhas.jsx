function Campanhas(props) {
    return (
        <li className="list">
            <div className="infos-personagem">
                <img alt="iconP" className="iconP" src={props.infosCampanha[0]}></img>
                <small>{props.infosCampanha[1]}</small>
            </div>
            <div className="infos-campanha">
                <h2>{props.infosCampanha[2]}</h2>
                <p>{props.infosCampanha[3]}</p>
            </div>
        </li>
    )
}

export default Campanhas